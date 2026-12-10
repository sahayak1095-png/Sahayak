using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Authorize]
[Route("api/notifications/admin")]
public class AdminNotificationsController(SahayakContext db) : ControllerBase
{
    private bool IsAdmin => User.HasClaim("admin", "true");

    [HttpGet]
    public async Task<IActionResult> Get()
    {
        if (!IsAdmin) return Forbid();
        var items = await db.AdminNotifications.AsNoTracking()
            .OrderByDescending(x => x.CreatedAt).Take(50)
            .Select(x => new { x.Id, x.Title, x.Message, x.Type, x.RelatedEntityId, x.ReferenceId, x.IsRead, x.CreatedAt })
            .ToListAsync();
        return Ok(new { items, unreadCount = await db.AdminNotifications.CountAsync(x => !x.IsRead) });
    }

    [HttpPut("{id:int}/read")]
    public async Task<IActionResult> MarkRead(int id)
    {
        if (!IsAdmin) return Forbid();
        var item = await db.AdminNotifications.FindAsync(id);
        if (item == null) return NotFound();
        item.IsRead = true;
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPut("read-all")]
    public async Task<IActionResult> MarkAllRead()
    {
        if (!IsAdmin) return Forbid();
        await db.AdminNotifications.Where(x => !x.IsRead).ExecuteUpdateAsync(update => update.SetProperty(x => x.IsRead, true));
        return NoContent();
    }
}
