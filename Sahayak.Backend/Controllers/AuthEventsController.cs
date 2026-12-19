using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Services;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/auth-events")]
public sealed class AuthEventsController(IAdminNotifier notifier, SahayakContext db) : ControllerBase
{
    [Authorize]
    [HttpPost("login")]
    public async Task<IActionResult> Login()
    {
        var uid = User.FindFirst("user_id")?.Value ??
                  User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var profile = string.IsNullOrWhiteSpace(uid) ? null :
            await db.MarketplaceUsers.AsNoTracking().Include(x => x.Roles)
                .SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        var phone = profile?.Phone ?? User.FindFirst("phone_number")?.Value;
        var name = profile?.DisplayName ?? User.FindFirst(System.Security.Claims.ClaimTypes.Name)?.Value ??
                   User.FindFirst("name")?.Value ?? "Not available";
        var actor = User.HasClaim("admin", "true") ? "Admin" :
            profile?.Roles.Count > 0 ? string.Join(" / ", profile.Roles.Select(x => x.Role).Distinct()) :
            "Customer / provider / seller";
        TimeZoneInfo india;
        try { india = TimeZoneInfo.FindSystemTimeZoneById("Asia/Kolkata"); }
        catch { india = TimeZoneInfo.FindSystemTimeZoneById("India Standard Time"); }
        var time = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, india);
        await notifier.SendAsync(
            "Saha-yak login successful",
            $"User: {name} ({actor})\nMobile: {phone ?? "Not available"}\nTime: {time:dd MMM yyyy, h:mm tt} IST\nLocation: Not available\nStatus: Successful",
            string.IsNullOrWhiteSpace(uid) ? null : uid[..Math.Min(uid.Length, 80)]);
        return NoContent();
    }
}