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
    public IActionResult Login([FromBody] AdminLoginRequest request)
    {
        var configuredUsername = Environment.GetEnvironmentVariable("ADMIN_USERNAME");
        var configuredPassword = Environment.GetEnvironmentVariable("ADMIN_PASSWORD");
        var signingSecret = Environment.GetEnvironmentVariable("ADMIN_JWT_SECRET");

        if (string.IsNullOrWhiteSpace(configuredUsername) ||
            string.IsNullOrWhiteSpace(configuredPassword) ||
            string.IsNullOrWhiteSpace(signingSecret) ||
            Encoding.UTF8.GetByteCount(signingSecret) < 32)
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { message = "Admin login is not configured. Contact the system administrator." });

        var usernameMatches = FixedTimeEquals(request.Username ?? string.Empty, configuredUsername);
        var passwordMatches = FixedTimeEquals(request.Password ?? string.Empty, configuredPassword);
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
            notBefore: now, expires: now.AddHours(2), signingCredentials: credentials);

        return Ok(new
        {
            success = true,
            token = new JwtSecurityTokenHandler().WriteToken(token),
            expiresAt = token.ValidTo
        });
    }

    private static bool FixedTimeEquals(string supplied, string expected)
    {
        var left = SHA256.HashData(Encoding.UTF8.GetBytes(supplied));
        var right = SHA256.HashData(Encoding.UTF8.GetBytes(expected));
        return CryptographicOperations.FixedTimeEquals(left, right);
    }
}
