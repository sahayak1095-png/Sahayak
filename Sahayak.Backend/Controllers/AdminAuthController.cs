using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/admin-auth")]
public sealed class AdminAuthController : ControllerBase
{
    private const string Issuer = "https://saha-yak.in/admin";
    private const string Audience = "sahayak-admin";

    public sealed record AdminLoginRequest(string Username, string Password);

    [AllowAnonymous]
    [HttpPost("login")]
    public IActionResult Login([FromBody] AdminLoginRequest request, ILogger<AdminAuthController> logger)
    {
        // Render values are sometimes pasted with surrounding whitespace/newlines. Normalize
        // configuration only; never log or return the credential material itself.
        var configuredUsername = Environment.GetEnvironmentVariable("ADMIN_USERNAME")?.Trim();
        var configuredPasswordHash = Environment.GetEnvironmentVariable("ADMIN_PASSWORD_HASH")?.Trim();
        var signingSecret = Environment.GetEnvironmentVariable("ADMIN_JWT_SECRET")?.Trim();

        if (string.IsNullOrWhiteSpace(configuredUsername) ||
            string.IsNullOrWhiteSpace(configuredPasswordHash) ||
            string.IsNullOrWhiteSpace(signingSecret) ||
            Encoding.UTF8.GetByteCount(signingSecret) < 32)
        {
            logger.LogError(
                "Admin login configuration invalid: usernamePresent={UsernamePresent}, passwordHashPresent={PasswordHashPresent}, jwtSecretPresent={JwtSecretPresent}, jwtSecretBytes={JwtSecretBytes}. Secret values are intentionally not logged.",
                !string.IsNullOrWhiteSpace(configuredUsername),
                !string.IsNullOrWhiteSpace(configuredPasswordHash),
                !string.IsNullOrWhiteSpace(signingSecret),
                signingSecret is null ? 0 : Encoding.UTF8.GetByteCount(signingSecret));
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { message = "Admin login is not configured correctly. Contact the system administrator." });
        }

        if (!HasValidPasswordHashFormat(configuredPasswordHash))
        {
            logger.LogError("Admin login configuration invalid: ADMIN_PASSWORD_HASH format or parameters are invalid. Hash value was not logged.");
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { message = "Admin login is not configured correctly. Contact the system administrator." });
        }

        var usernameMatches = FixedTimeEquals(request.Username ?? string.Empty, configuredUsername);
        var passwordMatches = VerifyPassword(request.Password ?? string.Empty, configuredPasswordHash);
        if (!usernameMatches || !passwordMatches)
            return Unauthorized(new { message = "Invalid admin username or password." });

        var now = DateTime.UtcNow;
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, configuredUsername),
            new Claim(ClaimTypes.Name, configuredUsername),
            new Claim(ClaimTypes.Role, "Admin"),
            new Claim("admin", "true")
        };
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingSecret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: Issuer, audience: Audience, claims: claims,
            notBefore: now, expires: now.AddDays(30), signingCredentials: credentials);

        return Ok(new
        {
            success = true,
            token = new JwtSecurityTokenHandler().WriteToken(token),
            expiresAt = token.ValidTo
        });
    }

    private static bool FixedTimeEquals(string left, string right)
    {
        var leftBytes = Encoding.UTF8.GetBytes(left);
        var rightBytes = Encoding.UTF8.GetBytes(right);
        return leftBytes.Length == rightBytes.Length &&
            CryptographicOperations.FixedTimeEquals(leftBytes, rightBytes);
    }

    // Validate the configured hash separately so a malformed Render value is not
    // misreported as an ordinary incorrect-password response.
    private static bool HasValidPasswordHashFormat(string encodedHash)
    {
        try
        {
            var parts = encodedHash.Split('
    {
        try
        {
            var parts = encodedHash.Split('$');
            if (parts.Length != 4 || parts[0] != "pbkdf2-sha256" ||
                !int.TryParse(parts[1], out var iterations) || iterations < 100000 || iterations > 1000000)
                return false;
            var salt = Convert.FromBase64String(parts[2]);
            var expected = Convert.FromBase64String(parts[3]);
            if (salt.Length < 16 || expected.Length != 32) return false;
            var actual = Rfc2898DeriveBytes.Pbkdf2(
                supplied, salt, iterations, HashAlgorithmName.SHA256, expected.Length);
            return CryptographicOperations.FixedTimeEquals(actual, expected);
        }
        catch (FormatException) { return false; }
    }
}
);
            if (parts.Length != 4 || parts[0] != "pbkdf2-sha256" ||
                !int.TryParse(parts[1], out var iterations) || iterations < 100000 || iterations > 1000000)
                return false;
            var salt = Convert.FromBase64String(parts[2]);
            var expected = Convert.FromBase64String(parts[3]);
            return salt.Length >= 16 && expected.Length == 32;
        }
        catch (FormatException) { return false; }
    }

    // Format: pbkdf2-sha256$iterations$base64-salt$base64-hash
    private static bool VerifyPassword(string supplied, string encodedHash)
    {
        try
        {
            var parts = encodedHash.Split('$');
            if (parts.Length != 4 || parts[0] != "pbkdf2-sha256" ||
                !int.TryParse(parts[1], out var iterations) || iterations < 100000 || iterations > 1000000)
                return false;
            var salt = Convert.FromBase64String(parts[2]);
            var expected = Convert.FromBase64String(parts[3]);
            if (salt.Length < 16 || expected.Length != 32) return false;
            var actual = Rfc2898DeriveBytes.Pbkdf2(
                supplied, salt, iterations, HashAlgorithmName.SHA256, expected.Length);
            return CryptographicOperations.FixedTimeEquals(actual, expected);
        }
        catch (FormatException) { return false; }
    }
}
