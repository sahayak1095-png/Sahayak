using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Sahayak.Backend.Services;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/auth-events")]
public sealed class AuthEventsController(IAdminNotifier notifier) : ControllerBase
{
    [Authorize]
    [HttpPost("login")]
    public async Task<IActionResult> Login()
    {
        var uid = User.FindFirst("user_id")?.Value ??
                  User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var phone = User.FindFirst("phone_number")?.Value;
        var actor = User.HasClaim("admin", "true") ? "Admin" : "Customer / provider / seller";
        var digits = new string((phone ?? string.Empty).Where(char.IsDigit).ToArray());
        var maskedPhone = digits.Length == 0 ? "Not supplied" : $"***{digits[^Math.Min(4, digits.Length)..]}";
        await notifier.SendAsync(
            "Successful login",
            $"Role: {actor}\nMobile: {maskedPhone}\nUTC: {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss}",
            string.IsNullOrWhiteSpace(uid) ? null : uid[..Math.Min(uid.Length, 80)]);
        return NoContent();
    }
}
