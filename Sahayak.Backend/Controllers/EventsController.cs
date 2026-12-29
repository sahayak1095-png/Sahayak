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
[Route("api/events/enquiries")]
public class EventsController(SahayakContext db, IAdminNotifier adminNotifier) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    private bool IsAdmin => User.HasClaim("admin", "true");

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateEventEnquiryDto dto)
    {
        var clientToday = DateTime.UtcNow.AddMinutes(dto.UtcOffsetMinutes).Date;
        if (dto.EventDate.Date < clientToday) return BadRequest("Choose an event date today or later.");
        var row = new EventEnquiry {
            ReferenceId = "EV-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            FirebaseUid = FirebaseUid, Name = dto.Name.Trim(), Phone = dto.Phone.Trim(),
            EventCategory = dto.EventCategory.Trim(), EventType = dto.EventType.Trim(), EventDate = DateTime.SpecifyKind(dto.EventDate.Date, DateTimeKind.Utc),
            EventTime = dto.EventTime.Trim(), Location = dto.Location.Trim(), GuestCount = dto.GuestCount, Budget = dto.Budget, Details = dto.Details.Trim()
        };
        await using (var transaction = await db.Database.BeginTransactionAsync())
        {
            db.EventEnquiries.Add(row);
            await db.SaveChangesAsync();
            db.AdminNotifications.Add(new AdminNotification { Title = "New event enquiry", Message = $"{row.ReferenceId}: {row.EventCategory} for {row.EventDate:dd MMM yyyy} in {row.Location}", Type = "EventEnquiry", RelatedEntityId = row.Id, ReferenceId = row.ReferenceId, IsRead = false, CreatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
            await transaction.CommitAsync();
        }
        // Notification delivery is best-effort: the enquiry and in-app admin notification are already saved.
        try { await adminNotifier.SendAsync("New event enquiry", $"{row.ReferenceId}: {row.EventCategory} for {row.EventDate:dd MMM yyyy} in {row.Location}.", row.ReferenceId); }
        catch { /* Do not report a failed enquiry after it has been persisted. */ }
        return Ok(new { row.Id, row.ReferenceId, row.Status, row.CreatedAt, row.UpdatedAt });
    }

    [Authorize]
    [HttpGet("mine")]
    public async Task<IActionResult> GetMine()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var rows = await db.EventEnquiries.AsNoTracking().Where(x => x.FirebaseUid == uid).OrderByDescending(x => x.CreatedAt).ToListAsync();
        return Ok(rows);
    }

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> AdminList()
    {
        if (!IsAdmin) return Forbid();
        return Ok(await db.EventEnquiries.AsNoTracking().OrderByDescending(x => x.CreatedAt).Take(300).ToListAsync());
    }

    [Authorize]
    [HttpPut("admin/{id:int}")]
    public async Task<IActionResult> AdminUpdate(int id, [FromBody] UpdateEventEnquiryDto dto)
    {
        if (!IsAdmin) return Forbid();
        var allowed = new[] { "New", "Checking availability", "Available", "Not available", "Awaiting payment", "Cancelled" };
        if (!allowed.Contains(dto.Status)) return BadRequest("Unsupported event enquiry status.");
        var row = await db.EventEnquiries.FindAsync(id);
        if (row == null) return NotFound();
        if (dto.ConfirmedAmount.HasValue)
        {
            if (dto.ConfirmedAmount.Value <= 0) return BadRequest("Confirmed booking amount must be greater than zero.");
            row.ConfirmedAmount = decimal.Round(dto.ConfirmedAmount.Value, 2);
            row.AdvanceAmount = decimal.Round(row.ConfirmedAmount.Value * 0.15m, 2);
        }
        if ((dto.Status == "Available" || dto.Status == "Awaiting payment") && (!row.ConfirmedAmount.HasValue || !row.AdvanceAmount.HasValue))
            return BadRequest("Set the confirmed booking amount before marking this enquiry available.");
        row.Status = dto.Status;
        row.UpdatedAt = DateTime.UtcNow;
        db.AdminActivityLogs.Add(new AdminActivityLog { ActorFirebaseUid = FirebaseUid ?? "admin", Action = "Updated event enquiry", EntityType = "EventEnquiry", EntityId = row.Id.ToString(), Summary = $"{row.ReferenceId} changed to {row.Status}", CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        return Ok(row);
    }
    [Authorize]
    [HttpDelete("admin/{id:int}")]
    public async Task<IActionResult> AdminDelete(int id)
    {
        if (!IsAdmin) return Forbid();
        var row = await db.EventEnquiries.FindAsync(id);
        if (row == null) return NotFound();
        if (row.Status == "Awaiting payment") return Conflict("An enquiry awaiting customer payment cannot be deleted. Cancel it first.");
        db.EventEnquiries.Remove(row);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

public class CreateEventEnquiryDto
{
    [Required, MaxLength(100)] public string Name { get; set; } = "";
    [Required, Phone, MaxLength(20)] public string Phone { get; set; } = "";
    [Required, MaxLength(80)] public string EventCategory { get; set; } = "";
    [Required, MaxLength(120)] public string EventType { get; set; } = "";
    public DateTime EventDate { get; set; }
    [MaxLength(40)] public string EventTime { get; set; } = "Flexible";
    [Range(-840, 840)] public int UtcOffsetMinutes { get; set; }
    [Required, MaxLength(180)] public string Location { get; set; } = "";
    [Range(1, 10000)] public int? GuestCount { get; set; }
    [Range(typeof(decimal), "1", "100000000")] public decimal? Budget { get; set; }
    [Required, MaxLength(2000)] public string Details { get; set; } = "";
}
public class UpdateEventEnquiryDto
{
    [Required, MaxLength(32)] public string Status { get; set; } = "";
    [Range(typeof(decimal), "0.01", "999999999")] public decimal? ConfirmedAmount { get; set; }
}
