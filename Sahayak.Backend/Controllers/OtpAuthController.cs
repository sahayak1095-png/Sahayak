using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;
using Sahayak.Backend.Services;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/auth/otp")]
[EnableRateLimiting("otp")]
public sealed class OtpAuthController(
    SahayakContext db,
    TwoFactorOtpService twoFactor,
    FirebaseIdentityService firebaseIdentity,
    ILogger<OtpAuthController> logger) : ControllerBase
{
    private static readonly TimeSpan ChallengeLifetime = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan ResendCooldown = TimeSpan.FromSeconds(30);
    private const int MaxAttempts = 5;

    [HttpPost("send")]
    public async Task<IActionResult> SendOtp([FromBody] SendOtpRequest request, CancellationToken cancellationToken)
    {
        if (!TryNormalizeIndianPhone(request.PhoneNumber, out var phone))
            return BadRequest(new { message = "Enter a valid 10-digit Indian mobile number." });

        var now = DateTime.UtcNow;
        var recent = await db.TwoFactorOtpChallenges.AsNoTracking()
            .Where(x => x.PhoneNumber == phone)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (recent != null && now - recent.CreatedAt < ResendCooldown)
            return StatusCode(StatusCodes.Status429TooManyRequests, new { message = "Please wait before requesting another OTP." });

        try
        {
            var providerSessionId = await twoFactor.SendSmsOtpAsync(phone, cancellationToken);
            var previous = await db.TwoFactorOtpChallenges
                .Where(x => x.PhoneNumber == phone && !x.IsConsumed)
                .ToListAsync(cancellationToken);
            foreach (var challenge in previous) challenge.IsConsumed = true;

            db.TwoFactorOtpChallenges.Add(new TwoFactorOtpChallenge
            {
                PhoneNumber = phone,
                ProviderSessionId = providerSessionId,
                CreatedAt = now,
                ExpiresAt = now.Add(ChallengeLifetime)
            });
            await db.SaveChangesAsync(cancellationToken);
            return Ok(new { message = "OTP sent successfully." });
        }
        catch (InvalidOperationException ex)
        {
            logger.LogError("OTP send is not configured: {Reason}", ex.Message);
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = "OTP service is not configured yet." });
        }
        catch (TwoFactorProviderException ex)
        {
            logger.LogWarning("2Factor rejected an OTP send request: {Reason}", ex.Message);
            return StatusCode(StatusCodes.Status502BadGateway, new { message = "Unable to send OTP right now. Please try again later." });
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "2Factor OTP send request failed.");
            return StatusCode(StatusCodes.Status502BadGateway, new { message = "OTP provider is temporarily unavailable." });
        }
    }

    [HttpPost("verify")]
    public async Task<IActionResult> VerifyOtp([FromBody] VerifyOtpRequest request, CancellationToken cancellationToken)
    {
        if (!TryNormalizeIndianPhone(request.PhoneNumber, out var phone))
            return BadRequest(new { message = "Enter a valid 10-digit Indian mobile number." });
        if (string.IsNullOrWhiteSpace(request.Otp) || request.Otp.Length is < 4 or > 8 || !request.Otp.All(char.IsDigit))
            return BadRequest(new { message = "Enter the OTP sent to your mobile number." });

        var challenge = await db.TwoFactorOtpChallenges
            .Where(x => x.PhoneNumber == phone && !x.IsConsumed)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (challenge == null || challenge.ExpiresAt <= DateTime.UtcNow || challenge.AttemptCount >= MaxAttempts)
            return BadRequest(new { message = "OTP expired. Please request a new OTP." });

        challenge.AttemptCount++;
        await db.SaveChangesAsync(cancellationToken);

        try
        {
            var verified = await twoFactor.VerifySmsOtpAsync(challenge.ProviderSessionId, request.Otp, cancellationToken);
            if (!verified)
            {
                if (challenge.AttemptCount >= MaxAttempts) challenge.IsConsumed = true;
                await db.SaveChangesAsync(cancellationToken);
                return BadRequest(new { message = "Incorrect OTP. Please try again." });
            }

            var identity = await firebaseIdentity.CreateCustomTokenForPhoneAsync(phone, cancellationToken);
            challenge.IsConsumed = true;
            await db.SaveChangesAsync(cancellationToken);
            return Ok(new { customToken = identity.CustomToken, uid = identity.Uid, phoneNumber = phone });
        }
        catch (InvalidOperationException ex)
        {
            logger.LogError("Firebase identity could not be issued after OTP verification: {Reason}", ex.Message);
            return Conflict(new { message = "This phone number is linked to an account that needs support. No existing account was changed." });
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "2Factor OTP verification request failed.");
            return StatusCode(StatusCodes.Status502BadGateway, new { message = "OTP provider is temporarily unavailable." });
        }
        catch (FirebaseAdmin.Auth.FirebaseAuthException ex)
        {
            logger.LogError(ex, "Firebase custom-token creation failed after OTP verification.");
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = "Sign-in is temporarily unavailable. Please request a new OTP." });
        }
    }

    private static bool TryNormalizeIndianPhone(string? input, out string normalized)
    {
        normalized = string.Empty;
        if (string.IsNullOrWhiteSpace(input)) return false;
        var digits = new string(input.Where(char.IsDigit).ToArray());
        if (digits.Length == 10)
            normalized = "+91" + digits;
        else if (digits.Length == 12 && digits.StartsWith("91", StringComparison.Ordinal))
            normalized = "+" + digits;
        else if (digits.Length == 11 && digits.StartsWith("0", StringComparison.Ordinal))
            normalized = "+91" + digits[1..];
        return normalized.Length == 13 && normalized.StartsWith("+91", StringComparison.Ordinal) &&
            normalized[3] is >= '6' and <= '9';
    }
}

public sealed class SendOtpRequest
{
    [Required, MaxLength(20)] public string PhoneNumber { get; set; } = string.Empty;
}

public sealed class VerifyOtpRequest
{
    [Required, MaxLength(20)] public string PhoneNumber { get; set; } = string.Empty;
    [Required, MinLength(4), MaxLength(8)] public string Otp { get; set; } = string.Empty;
}
