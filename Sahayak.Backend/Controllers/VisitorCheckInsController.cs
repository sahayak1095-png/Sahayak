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
        if (name.Length > 80)
            return BadRequest(new { message = "Name must be 80 characters or fewer." });

        var permission = request.LocationPermissionStatus?.Trim();
        if (permission is not ("Granted" or "Denied" or "Skipped"))
            return BadRequest(new { message = "Invalid location permission status." });

        var hasLatitude = request.Latitude.HasValue;
        var hasLongitude = request.Longitude.HasValue;
        if (hasLatitude != hasLongitude)
            return BadRequest(new { message = "Both latitude and longitude are required." });
        if (hasLatitude && (request.Latitude!.Value < -90 || request.Latitude.Value > 90 ||
                            request.Longitude!.Value < -180 || request.Longitude.Value > 180))
            return BadRequest(new { message = "Location coordinates are invalid." });
        if (permission != "Granted" && hasLatitude)
            return BadRequest(new { message = "Coordinates can only be sent after location permission is granted." });
        if (permission == "Granted" && !hasLatitude)
            permission = "GrantedUnavailable";

        var row = new VisitorCheckIn
        {
            Name = name ?? string.Empty,
            LocationPermissionStatus = permission,
            Latitude = request.Latitude,
            Longitude = request.Longitude,
            AccuracyMeters = request.AccuracyMeters.HasValue && request.AccuracyMeters.Value >= 0 && request.AccuracyMeters.Value <= 100000 ? request.AccuracyMeters : null,
            CreatedAt = DateTime.UtcNow
        };
        db.VisitorCheckIns.Add(row);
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
                x.Id, x.Name, x.LocationPermissionStatus, x.Latitude, x.Longitude,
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
    [MaxLength(80)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string LocationPermissionStatus { get; set; } = "Skipped";
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public double? AccuracyMeters { get; set; }
}
