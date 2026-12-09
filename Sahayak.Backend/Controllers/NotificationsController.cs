using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/notifications")]
[Authorize]
public class NotificationsController(SahayakContext db) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

    [HttpGet("mine")]
    public async Task<IActionResult> Mine([FromQuery] int limit = 50)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        limit = Math.Clamp(limit, 1, 100);
        var unreadCount = await db.MarketplaceNotifications.CountAsync(x => x.RecipientFirebaseUid == uid && !x.IsRead);
        var rows = await db.MarketplaceNotifications.AsNoTracking()
            .Where(x => x.RecipientFirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt)
            .Take(limit)
            .Select(x => new { x.Id, x.Title, x.Message, x.Type, x.RelatedEntityType, x.RelatedEntityId, x.IsRead, x.CreatedAt })
            .ToListAsync();
        return Ok(new { items = rows, unreadCount });
    }

    [HttpPut("{id:long}/read")]
    public async Task<IActionResult> MarkRead(long id)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var item = await db.MarketplaceNotifications
            .SingleOrDefaultAsync(x => x.Id == id && x.RecipientFirebaseUid == uid);
        if (item == null) return NotFound();
        if (!item.IsRead)
        {
            item.IsRead = true;
            item.ReadAt = DateTime.UtcNow;
            await db.SaveChangesAsync();
        }
        return Ok(new { item.Id, item.IsRead, item.ReadAt });
    }

    [HttpPut("read-all")]
    public async Task<IActionResult> MarkAllRead()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var unread = await db.MarketplaceNotifications
            .Where(x => x.RecipientFirebaseUid == uid && !x.IsRead)
            .ToListAsync();
        var now = DateTime.UtcNow;
        foreach (var item in unread) { item.IsRead = true; item.ReadAt = now; }
        if (unread.Count > 0) await db.SaveChangesAsync();
        return Ok(new { updated = unread.Count });
    }
}