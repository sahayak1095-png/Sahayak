using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;
using Sahayak.Backend.Services;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/resorts/enquiries")]
public class ResortEnquiriesController(SahayakContext db, IAdminNotifier adminNotifier) : ControllerBase
{
    private bool IsAdmin => User.HasClaim("admin", "true");
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateResortEnquiryDto dto)
    {
        if (dto.CheckIn.Date < DateTime.UtcNow.Date || dto.CheckOut.Date <= dto.CheckIn.Date)
            return BadRequest("Choose a valid check-in and check-out date.");
        var resort = await db.ResortListings.AsNoTracking()
            .SingleOrDefaultAsync(x => x.Id == dto.ResortListingId && x.Status == "Published");
        if (resort == null) return NotFound("This resort is no longer available for enquiries.");
        var row = new ResortEnquiry
        {
            ReferenceId = "STQ-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            ResortListingId = resort.Id, ResortName = resort.Name, Name = dto.Name.Trim(),
            Phone = dto.Phone.Trim(), CheckIn = DateTime.SpecifyKind(dto.CheckIn.Date, DateTimeKind.Utc),
            CheckOut = DateTime.SpecifyKind(dto.CheckOut.Date, DateTimeKind.Utc), Adults = dto.Adults,
            Children = dto.Children, Rooms = dto.Rooms, RoomPreference = dto.RoomPreference,
            Budget = dto.Budget?.Trim() ?? "", Message = dto.Message?.Trim() ?? ""
        };
        db.ResortEnquiries.Add(row);
        await db.SaveChangesAsync();
        db.AdminNotifications.Add(new AdminNotification
        {
            Title = "New resort enquiry",
            Message = $"{row.ReferenceId}: {row.ResortName}, {row.Adults + row.Children} guests, {row.CheckIn:dd MMM}–{row.CheckOut:dd MMM}",
            Type = "ResortEnquiry", RelatedEntityId = row.Id, ReferenceId = row.ReferenceId,
            IsRead = false, CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
        await adminNotifier.SendAsync("New resort enquiry", $"{row.ReferenceId}: {row.ResortName}, {row.Adults + row.Children} guests, {row.CheckIn:dd MMM}–{row.CheckOut:dd MMM}.", row.ReferenceId);
        return Ok(new { row.Id, row.ReferenceId, row.Status, row.CreatedAt });
    }

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> AdminList()
    {
        if (!IsAdmin) return Forbid();
        return Ok(await db.ResortEnquiries.AsNoTracking().OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync());
    }

    [Authorize]
    [HttpPut("admin/{id:int}")]
    public async Task<IActionResult> AdminUpdate(int id, [FromBody] UpdateResortEnquiryDto dto)
    {
        if (!IsAdmin) return Forbid();
        var allowed = new[] { "New", "Contacted", "Available", "Unavailable", "Confirmed", "Cancelled" };
        if (!allowed.Contains(dto.Status)) return BadRequest("Unsupported resort enquiry status.");
        var row = await db.ResortEnquiries.FindAsync(id);
        if (row == null) return NotFound();
        row.Status = dto.Status;
        row.UpdatedAt = DateTime.UtcNow;
        db.AdminActivityLogs.Add(new AdminActivityLog
        {
            ActorFirebaseUid = FirebaseUid ?? "admin", Action = "Updated resort enquiry",
            EntityType = "ResortEnquiry", EntityId = row.Id.ToString(),
            Summary = $"{row.ReferenceId} changed to {row.Status}", CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
        return Ok(row);
    }

    [Authorize]
    [HttpDelete("admin/{id:int}")]
    public async Task<IActionResult> AdminDelete(int id)
    {
        if (!IsAdmin) return Forbid();
        var row = await db.ResortEnquiries.FindAsync(id);
        if (row == null) return NotFound();
        if (row.Status == "Confirmed")
            return Conflict("A confirmed booking cannot be deleted. Cancel the booking first.");
        db.ResortEnquiries.Remove(row);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

public class CreateResortEnquiryDto
{
    [Range(1, int.MaxValue)] public int ResortListingId { get; set; }
    [Required, MaxLength(100)] public string Name { get; set; } = "";
    [Required, Phone, MaxLength(20)] public string Phone { get; set; } = "";
    public DateTime CheckIn { get; set; }
    public DateTime CheckOut { get; set; }
    [Range(1, 50)] public int Adults { get; set; } = 1;
    [Range(0, 50)] public int Children { get; set; }
    [Range(1, 30)] public int Rooms { get; set; } = 1;
    [Required, MaxLength(12)] public string RoomPreference { get; set; } = "Any";
    [MaxLength(120)] public string? Budget { get; set; }
    [MaxLength(1500)] public string? Message { get; set; }
}
public class UpdateResortEnquiryDto
{
    [Required, MaxLength(24)] public string Status { get; set; } = "";
}
