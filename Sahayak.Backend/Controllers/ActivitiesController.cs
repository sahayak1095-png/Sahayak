using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/activities")]
public class ActivitiesController(SahayakContext db) : ControllerBase
{
    private string? Uid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    private bool IsAdmin => User.HasClaim("admin", "true");

    [HttpGet]
    public async Task<IActionResult> PublicList() => Ok(await db.ActivityListings.AsNoTracking().Where(x => x.IsPublished).OrderBy(x => x.Name).ToListAsync());

    [Authorize]
    [HttpPost("bookings")]
    public async Task<IActionResult> Book([FromBody] CreateActivityBookingDto dto)
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        var activity = await db.ActivityListings.FirstOrDefaultAsync(x => x.Id == dto.ActivityListingId && x.IsPublished);
        if (activity == null) return NotFound("This activity is not currently available.");
        var customerLocalDate = DateTime.UtcNow.AddMinutes(dto.UtcOffsetMinutes).Date;
        if (dto.ActivityDate.Date < customerLocalDate) return BadRequest("Choose today or a future activity date.");

        List<string> configuredSlots;
        try
        {
            configuredSlots = JsonSerializer.Deserialize<List<string>>(activity.SlotsJson ?? "[]") ?? [];
        }
        catch (JsonException)
        {
            return Conflict("The activity schedule is being updated. Please try again later.");
        }
        var requestedSlot = dto.Slot.Trim();
        if (configuredSlots.Count == 0 || !configuredSlots.Any(slot =>
            string.Equals(slot?.Trim(), requestedSlot, StringComparison.OrdinalIgnoreCase)))
        {
            return BadRequest("Choose one of the available slots shown for this activity.");
        }
        await using var transaction = await db.Database.BeginTransactionAsync();
        var booking = new ActivityBooking { ReferenceId = "ACT-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(), ActivityListingId = activity.Id, FirebaseUid = Uid, CustomerName = dto.CustomerName.Trim(), Phone = dto.Phone.Trim(), ActivityDate = DateTime.SpecifyKind(dto.ActivityDate.Date, DateTimeKind.Utc), Slot = dto.Slot.Trim(), Participants = dto.Participants, TotalAmount = activity.PricePerPerson * dto.Participants };
        db.ActivityBookings.Add(booking);
        await db.SaveChangesAsync();

        // Save the booking first so the notification can reference its real database ID.
        db.AdminNotifications.Add(new AdminNotification { Title = "New activity booking request", Message = $"{booking.ReferenceId}: {activity.Name}, {booking.Participants} participant(s), {booking.ActivityDate:dd MMM yyyy} {booking.Slot}", Type = "ActivityBooking", RelatedEntityId = booking.Id, ReferenceId = booking.ReferenceId, IsRead = false, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return Ok(booking);
    }

    [Authorize]
    [HttpGet("bookings/mine")]
    public async Task<IActionResult> Mine()
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        return Ok(await db.ActivityBookings.AsNoTracking().Include(x => x.Activity).Where(x => x.FirebaseUid == Uid).OrderByDescending(x => x.CreatedAt).ToListAsync());
    }

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> AdminList()
    {
        if (!IsAdmin) return Forbid();
        return Ok(await db.ActivityListings.AsNoTracking().OrderByDescending(x => x.UpdatedAt).ToListAsync());
    }

    [Authorize]
    [HttpPost("admin")]
    public async Task<IActionResult> Create([FromBody] SaveActivityDto dto)
    {
        if (!IsAdmin) return Forbid();
        var row = new ActivityListing { ReferenceId = "ACTV-" + Guid.NewGuid().ToString("N")[..8].ToUpperInvariant() };
        Apply(row, dto); db.ActivityListings.Add(row); await db.SaveChangesAsync(); return Ok(row);
    }

    [Authorize]
    [HttpPut("admin/{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] SaveActivityDto dto)
    {
        if (!IsAdmin) return Forbid();
        var row = await db.ActivityListings.FindAsync(id); if (row == null) return NotFound();
        Apply(row, dto); row.UpdatedAt = DateTime.UtcNow; await db.SaveChangesAsync(); return Ok(row);
    }

    [Authorize]
    [HttpDelete("admin/{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!IsAdmin) return Forbid();
        var row = await db.ActivityListings.FindAsync(id); if (row == null) return NotFound();
        if (await db.ActivityBookings.AnyAsync(x => x.ActivityListingId == id && x.Status == "Confirmed")) return Conflict("An activity with confirmed bookings cannot be deleted. Unpublish it instead.");
        db.ActivityListings.Remove(row); await db.SaveChangesAsync(); return NoContent();
    }

    [Authorize]
    [HttpGet("bookings/admin")]
    public async Task<IActionResult> AdminBookings()
    {
        if (!IsAdmin) return Forbid();
        return Ok(await db.ActivityBookings.AsNoTracking().Include(x => x.Activity).OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync());
    }

    [Authorize]
    [HttpPut("bookings/admin/{id:int}")]
    public async Task<IActionResult> ReviewBooking(int id, [FromBody] ReviewActivityBookingDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (dto.Status is not ("Confirmed" or "Rejected" or "Pending")) return BadRequest("Choose Pending, Confirmed or Rejected.");
        var row = await db.ActivityBookings.FindAsync(id); if (row == null) return NotFound();
        row.Status = dto.Status; row.AdminNote = (dto.AdminNote ?? "").Trim(); row.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(); return Ok(row);
    }

    private static void Apply(ActivityListing row, SaveActivityDto dto)
    {
        row.HostName = dto.HostName.Trim(); row.Name = dto.Name.Trim(); row.Category = dto.Category.Trim(); row.Description = dto.Description.Trim(); row.PickupLocation = dto.PickupLocation.Trim(); row.TimingsJson = dto.TimingsJson; row.SlotsJson = dto.SlotsJson; row.ImagesJson = dto.ImagesJson; row.VideoUrl = dto.VideoUrl.Trim(); row.PricePerPerson = dto.PricePerPerson; row.Rating = dto.Rating; row.ReviewCount = dto.ReviewCount; row.IsPublished = dto.IsPublished;
    }
}

public class SaveActivityDto
{
    [Required, MaxLength(120)] public string HostName { get; set; } = "Dolphin Adventure";
    [Required, MaxLength(160)] public string Name { get; set; } = "";
    [MaxLength(200)] public string Category { get; set; } = "Water Activities";
    [MaxLength(2500)] public string Description { get; set; } = "";
    [MaxLength(300)] public string PickupLocation { get; set; } = "";
    public string TimingsJson { get; set; } = "[]";
    public string SlotsJson { get; set; } = "[]";
    public string ImagesJson { get; set; } = "[]";
    [MaxLength(1000)] public string VideoUrl { get; set; } = "";
    [Range(typeof(decimal), "0", "10000000")] public decimal PricePerPerson { get; set; }
    [Range(typeof(decimal), "0", "5")] public decimal Rating { get; set; }
    [Range(0, 1000000)] public int ReviewCount { get; set; }
    public bool IsPublished { get; set; }
}
public class CreateActivityBookingDto
{
    [Range(1, int.MaxValue)] public int ActivityListingId { get; set; }
    [Required, MaxLength(120)] public string CustomerName { get; set; } = "";
    [Required, Phone, MaxLength(20)] public string Phone { get; set; } = "";
    public DateTime ActivityDate { get; set; }
    [Required, MaxLength(80)] public string Slot { get; set; } = "";
    [Range(1, 100)] public int Participants { get; set; }
    [Range(-840, 840)] public int UtcOffsetMinutes { get; set; }
}
public class ReviewActivityBookingDto
{
    [Required] public string Status { get; set; } = "Pending";
    [MaxLength(1000)] public string? AdminNote { get; set; }
}