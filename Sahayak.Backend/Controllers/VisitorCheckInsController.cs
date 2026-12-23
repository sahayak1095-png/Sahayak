using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/visitor-checkins")]
public class VisitorCheckInsController(SahayakContext db) : ControllerBase
{
    [HttpPost]
    [AllowAnonymous]
    public async Task<IActionResult> Create([FromBody] CreateVisitorCheckInRequest request)
    {
        var name = request.Name?.Trim();
        var location = request.Location?.Trim();
        if (string.IsNullOrWhiteSpace(name) || name.Length > 80)
            return BadRequest(new { message = "A valid name is required." });
        if (string.IsNullOrWhiteSpace(location) || location.Length > 160)
            return BadRequest(new { message = "A valid location is required." });

        var row = new VisitorCheckIn
        {
            Name = name,
            Location = location,
            LocationPermissionStatus = "Manual",
            CreatedAt = DateTime.UtcNow
        };
        db.VisitorCheckIns.Add(row);
        await db.SaveChangesAsync();

        // Persist an in-app admin notification for the new visitor check-in.
        // The Telegram activity middleware independently sends the matching alert.
        db.AdminNotifications.Add(new AdminNotification
        {
            Title = "New visitor check-in",
            Message = $"Name: {row.Name} | Location: {row.Location}",
            Type = "Visitor",
            RelatedEntityId = row.Id,
            ReferenceId = $"VIS-{row.Id}",
            IsRead = false,
            CreatedAt = row.CreatedAt
        });
        await db.SaveChangesAsync();

        return Ok(new { id = row.Id, createdAt = row.CreatedAt });
    }

    [HttpGet("admin")]
    [Authorize]
    public async Task<IActionResult> AdminList([FromQuery] int limit = 250)
    {
        if (!User.HasClaim("admin", "true")) return Forbid();
        limit = Math.Clamp(limit, 1, 500);
        var rows = await db.VisitorCheckIns.AsNoTracking()
            .OrderByDescending(x => x.CreatedAt).Take(limit)
            .Select(x => new
            {
                x.Id, x.Name, x.Location, x.LocationPermissionStatus, x.Latitude, x.Longitude,
                x.AccuracyMeters, x.CreatedAt
            }).ToListAsync();
        return Ok(rows);
    }

    [HttpDelete("admin/{id:int}")]
    [Authorize]
    public async Task<IActionResult> DeleteAdmin(int id)
    {
        if (!User.HasClaim("admin", "true")) return Forbid();
        var row = await db.VisitorCheckIns.FindAsync(id);
        if (row == null) return NotFound();
        db.VisitorCheckIns.Remove(row);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

public class CreateVisitorCheckInRequest
{
    [Required, MaxLength(80)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(160)] public string Location { get; set; } = string.Empty;
}
