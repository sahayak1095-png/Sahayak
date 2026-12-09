using System.Security.Claims;
using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/dashboard")]
[Authorize]
public class DashboardController(SahayakContext db) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    private bool IsAdmin => User.HasClaim("admin", "true");

    private void AddAdminActivity(string action, string entityType, string entityId, string summary)
    {
        var actor = FirebaseUid;
        if (string.IsNullOrWhiteSpace(actor)) return;
        db.AdminActivityLogs.Add(new Sahayak.Backend.Models.AdminActivityLog
        {
            ActorFirebaseUid = actor, Action = action, EntityType = entityType,
            EntityId = entityId, Summary = summary, CreatedAt = DateTime.UtcNow
        });
    }

    [HttpGet("provider-profile")]
    public async Task<IActionResult> ProviderProfile()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var profile = await db.ServiceProviderProfiles.AsNoTracking()
            .Where(x => x.FirebaseUid == uid)
            .Select(x => new { x.DisplayName, x.PrimaryCategory, x.ServiceAreasJson, x.Bio, x.VerificationStatus, x.Status, x.IsAvailable })
            .SingleOrDefaultAsync();
        return profile == null ? NotFound() : Ok(profile);
    }

    [HttpPut("provider-availability")]
    public async Task<IActionResult> UpdateProviderAvailability([FromBody] ProviderAvailabilityDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var profile = await db.ServiceProviderProfiles.SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (profile == null) return NotFound("Save your provider profile first.");
        if (profile.Status == "Suspended") return Forbid();
        profile.IsAvailable = dto.IsAvailable;
        profile.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { profile.IsAvailable, profile.UpdatedAt });
    }

    [HttpGet("my-property-enquiries")]
    public async Task<IActionResult> MyPropertyEnquiries()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var rows = await db.PropertyEnquiries.AsNoTracking()
            .Where(x => x.EnquirerFirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt)
            .Take(100)
            .Select(x => new { x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing!.Title, PropertyReference = x.PropertyListing!.ReferenceId, x.Message, x.Status, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpGet("my-property-visits")]
    public async Task<IActionResult> MyPropertyVisits()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var rows = await db.PropertyVisits.AsNoTracking()
            .Where(x => x.VisitorFirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt)
            .Take(100)
            .Select(x => new { x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing!.Title, PropertyType = x.PropertyListing!.PropertyType, PropertyReference = x.PropertyListing!.ReferenceId, PropertyCity = x.PropertyListing!.City, PropertyLocality = x.PropertyListing!.Locality, PropertyPrice = x.PropertyListing!.Price, PropertyArea = x.PropertyListing!.LandArea, PropertyAreaUnit = x.PropertyListing!.LandAreaUnit, PropertyImagesJson = x.PropertyListing!.ImagesJson, PropertyDescription = x.PropertyListing!.Description, x.PreferredDate, x.PreferredTime, x.AdminAdjustedDate, x.AdminAdjustedTime, x.ConfirmedDate, x.ConfirmedTime, x.MeetupLocationUrl, x.MeetupInstructions, x.PaymentStatus, x.VisitFeeAmount, x.AdminRemarks, x.Status, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpGet("received-property-enquiries")]
    public async Task<IActionResult> ReceivedPropertyEnquiries()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var rows = await db.PropertyEnquiries.AsNoTracking()
            .Where(x => x.PropertyListing!.OwnerFirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt)
            .Take(100)
            .Select(x => new { x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing!.Title, PropertyReference = x.PropertyListing!.ReferenceId, x.Name, x.Phone, x.Message, x.Status, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpGet("received-property-visits")]
    public async Task<IActionResult> ReceivedPropertyVisits()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var rows = await db.PropertyVisits.AsNoTracking()
            .Where(x => x.PropertyListing!.OwnerFirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt)
            .Take(100)
            .Select(x => new { x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing!.Title, PropertyReference = x.PropertyListing!.ReferenceId, x.Name, x.Phone, x.PreferredDate, x.PreferredTime, x.AdminAdjustedDate, x.AdminAdjustedTime, x.ConfirmedDate, x.ConfirmedTime, x.MeetupLocationUrl, x.MeetupInstructions, x.PaymentStatus, x.VisitFeeAmount, x.AdminRemarks, x.Status, x.CreatedAt, PropertyType = x.PropertyListing!.PropertyType, PropertyCity = x.PropertyListing!.City, PropertyLocality = x.PropertyListing!.Locality, PropertyPrice = x.PropertyListing!.Price, PropertyArea = x.PropertyListing!.LandArea, PropertyAreaUnit = x.PropertyListing!.LandAreaUnit, PropertyImagesJson = x.PropertyListing!.ImagesJson, PropertyDescription = x.PropertyListing!.Description })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpGet("admin/properties")]
    public async Task<IActionResult> AdminProperties()
    {
        if (!IsAdmin) return Forbid();
        var rows = await (from p in db.PropertyListings.AsNoTracking()
                          join u in db.MarketplaceUsers.AsNoTracking() on p.OwnerFirebaseUid equals u.FirebaseUid into owners
                          from owner in owners.DefaultIfEmpty()
                          orderby p.CreatedAt descending
                          select new
                          {
                              p.Id, p.ReferenceId, p.Title, p.PropertyType, p.ListingType, p.Price,
                              p.LandArea, p.LandAreaUnit, p.City, p.Locality, p.Status, p.CreatedAt,
                              p.ImagesJson, p.Description, OwnerName = owner == null ? "Unknown owner" : owner.DisplayName,
                              OwnerPhone = owner == null ? "" : owner.Phone
                          }).Take(200).ToListAsync();
        return Ok(rows);
    }

    [HttpGet("admin/property-enquiries")]
    public async Task<IActionResult> AdminPropertyEnquiries()
    {
        if (!IsAdmin) return Forbid();
        var rows = await db.PropertyEnquiries.AsNoTracking()
            .OrderByDescending(x => x.CreatedAt).Take(250)
            .Select(x => new { x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing!.Title,
                PropertyReference = x.PropertyListing!.ReferenceId, OwnerFirebaseUid = x.PropertyListing!.OwnerFirebaseUid,
                x.Name, x.Phone, x.Message, x.Status, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpGet("admin/property-visits")]
    public async Task<IActionResult> AdminPropertyVisits()
    {
        if (!IsAdmin) return Forbid();
        var rows = await db.PropertyVisits.AsNoTracking()
            .OrderByDescending(x => x.CreatedAt).Take(250)
            .Select(x => new { x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing!.Title,
                PropertyReference = x.PropertyListing!.ReferenceId, OwnerFirebaseUid = x.PropertyListing!.OwnerFirebaseUid,
                x.Name, x.Phone, x.PreferredDate, x.PreferredTime, x.AdminAdjustedDate, x.AdminAdjustedTime, x.ConfirmedDate, x.ConfirmedTime,
                x.MeetupLocationUrl, x.MeetupInstructions, x.PaymentStatus, x.VisitFeeAmount, x.AdminRemarks,
                PropertyType = x.PropertyListing!.PropertyType, PropertyCity = x.PropertyListing!.City,
                PropertyLocality = x.PropertyListing!.Locality, PropertyPrice = x.PropertyListing!.Price,
                PropertyArea = x.PropertyListing!.LandArea, PropertyAreaUnit = x.PropertyListing!.LandAreaUnit,
                PropertyImagesJson = x.PropertyListing!.ImagesJson, PropertyDescription = x.PropertyListing!.Description,
                x.Status, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpPut("admin/property-enquiries/{id:int}/status")]
    public async Task<IActionResult> UpdateAdminPropertyEnquiryStatus(int id, [FromBody] AdminPropertyActivityStatusDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!new[] { "New", "Contacted", "Closed" }.Contains(dto.Status)) return BadRequest("Unsupported enquiry status.");
        var item = await db.PropertyEnquiries.FindAsync(id);
        if (item == null) return NotFound();
        item.Status = dto.Status;
        AddAdminActivity("Updated property enquiry", "PropertyEnquiry", id.ToString(), $"Property enquiry #{id} changed to {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.Status });
    }

    [HttpPut("admin/property-visits/{id:int}")]
    public async Task<IActionResult> EditAdminPropertyVisit(int id, [FromBody] AdminPropertyVisitUpdateDto dto)
    {
        if (!IsAdmin) return Forbid();
        var item = await db.PropertyVisits.FindAsync(id);
        if (item == null) return NotFound();
        var statuses = new[] { "Requested", "AwaitingPayment", "PaymentVerification", "Confirmed", "Rejected", "Cancelled", "Completed" };
        var paymentStatuses = new[] { "AwaitingPayment", "PaymentVerification", "Paid", "Rejected" };
        if (!statuses.Contains(dto.Status) || !paymentStatuses.Contains(dto.PaymentStatus))
            return BadRequest("Unsupported visit or payment status.");
        if (dto.Status == "Confirmed" && (dto.PaymentStatus != "Paid" || !dto.ConfirmedDate.HasValue ||
            string.IsNullOrWhiteSpace(dto.ConfirmedTime) || string.IsNullOrWhiteSpace(dto.MeetupLocationUrl)))
            return BadRequest("To confirm a visit, verify the ₹149 payment and provide the final date, time and Google Maps meetup link.");
        if (dto.ConfirmedDate.HasValue && dto.ConfirmedDate.Value.Date < DateTime.UtcNow.Date)
            return BadRequest("Confirmed visit date cannot be in the past.");
        if (dto.MeetupLocationUrl?.Length > 1000 || dto.MeetupInstructions?.Length > 1000 || dto.AdminRemarks?.Length > 1000)
            return BadRequest("Visit details exceed the allowed length.");
        if (!string.IsNullOrWhiteSpace(dto.MeetupLocationUrl) &&
            (!Uri.TryCreate(dto.MeetupLocationUrl, UriKind.Absolute, out var mapUri) ||
             (mapUri.Scheme != Uri.UriSchemeHttps && mapUri.Scheme != Uri.UriSchemeHttp)))
            return BadRequest("Enter a valid Google Maps URL.");
        if (!string.IsNullOrWhiteSpace(dto.Name)) item.Name = dto.Name.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Phone)) item.Phone = dto.Phone.Trim();
        item.AdminAdjustedDate = dto.AdminAdjustedDate.HasValue ? DateTime.SpecifyKind(dto.AdminAdjustedDate.Value, DateTimeKind.Utc) : null;
        item.AdminAdjustedTime = dto.AdminAdjustedTime?.Trim();
        item.ConfirmedDate = dto.ConfirmedDate.HasValue ? DateTime.SpecifyKind(dto.ConfirmedDate.Value, DateTimeKind.Utc) : null;
        item.ConfirmedTime = dto.ConfirmedTime?.Trim();
        item.MeetupLocationUrl = dto.MeetupLocationUrl?.Trim();
        item.MeetupInstructions = dto.MeetupInstructions?.Trim();
        item.PaymentStatus = dto.PaymentStatus;
        item.AdminRemarks = dto.AdminRemarks?.Trim();
        item.Status = dto.Status;
        AddAdminActivity("Edited property visit", "PropertyVisit", id.ToString(),
            $"Visit #{id}: status {dto.Status}, payment {dto.PaymentStatus}, confirmed {dto.ConfirmedDate:yyyy-MM-dd} {dto.ConfirmedTime}");
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.Status, item.PaymentStatus, item.ConfirmedDate, item.ConfirmedTime, item.MeetupLocationUrl });
    }

    [HttpPut("admin/property-visits/{id:int}/status")]
    public async Task<IActionResult> UpdateAdminPropertyVisitStatus(int id, [FromBody] AdminPropertyActivityStatusDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!new[] { "Requested", "AwaitingPayment", "PaymentVerification", "Confirmed", "Rejected", "Cancelled", "Completed" }.Contains(dto.Status)) return BadRequest("Unsupported visit status.");
        var item = await db.PropertyVisits.FindAsync(id);
        if (item == null) return NotFound();
        if (dto.Status == "Confirmed" && (item.PaymentStatus != "Paid" || !item.ConfirmedDate.HasValue ||
            string.IsNullOrWhiteSpace(item.ConfirmedTime) || string.IsNullOrWhiteSpace(item.MeetupLocationUrl)))
            return BadRequest("Use the full visit editor, verify payment and add final schedule and meetup location before confirming.");
        item.Status = dto.Status;
        AddAdminActivity("Updated property visit", "PropertyVisit", id.ToString(), $"Property visit #{id} changed to {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.Status, item.PaymentStatus });
    }
}

public class ProviderAvailabilityDto { public bool IsAvailable { get; set; } }


public class AdminPropertyActivityStatusDto { public string Status { get; set; } = string.Empty; }

public class AdminPropertyVisitUpdateDto
{
    [Required, MaxLength(120)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    public DateTime PreferredDate { get; set; }
    [Required, MaxLength(40)] public string PreferredTime { get; set; } = string.Empty;
    public DateTime? AdminAdjustedDate { get; set; }
    [MaxLength(40)] public string? AdminAdjustedTime { get; set; }
    public DateTime? ConfirmedDate { get; set; }
    [MaxLength(40)] public string? ConfirmedTime { get; set; }
    [MaxLength(1000)] public string? MeetupLocationUrl { get; set; }
    [MaxLength(1000)] public string? MeetupInstructions { get; set; }
    [Required, MaxLength(20)] public string PaymentStatus { get; set; } = "AwaitingPayment";
    [MaxLength(1000)] public string? AdminRemarks { get; set; }
    [Required, MaxLength(20)] public string Status { get; set; } = "Requested";
}
