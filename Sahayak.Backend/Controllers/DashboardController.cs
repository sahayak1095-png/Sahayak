using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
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
        if (dto.IsAvailable && (profile.VerificationStatus != "Verified" || profile.Status != "Active"))
            return BadRequest("Your provider profile must be verified and active before you can become available.");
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

    [HttpGet("my-property-unlocks")]
    public async Task<IActionResult> MyPropertyUnlocks()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var rows = await db.PropertyPayments.AsNoTracking()
            .Where(x => x.CustomerFirebaseUid == uid && x.Purpose == "Unlock")
            .OrderByDescending(x => x.UpdatedAt)
            .Take(100)
            .Select(x => new
            {
                x.Id, x.PropertyListingId,
                PropertyTitle = x.PropertyListing.Title,
                PropertyReference = x.PropertyListing.ReferenceId,
                ListedByType = x.Status == "Approved" ? x.PropertyListing.ListedByType : null,
                PropertyType = x.Status == "Approved" ? x.PropertyListing.PropertyType : null,
                ListingType = x.Status == "Approved" ? x.PropertyListing.ListingType : null,
                Price = x.Status == "Approved" ? (decimal?)x.PropertyListing.Price : null,
                LandArea = x.Status == "Approved" ? x.PropertyListing.LandArea : null,
                LandAreaUnit = x.Status == "Approved" ? x.PropertyListing.LandAreaUnit : null,
                Locality = x.Status == "Approved" ? x.PropertyListing.Locality : null,
                City = x.Status == "Approved" ? x.PropertyListing.City : null,
                Address = x.Status == "Approved" ? x.PropertyListing.Address : null,
                PinCode = x.Status == "Approved" ? x.PropertyListing.PinCode : null,
                Description = x.Status == "Approved" ? x.PropertyListing.Description : null,
                ContactPhone = x.Status == "Approved" ? x.PropertyListing.ContactPhone : null,
                ImagesJson = x.Status == "Approved" ? x.PropertyListing.ImagesJson : null,
                VideosJson = x.Status == "Approved" ? x.PropertyListing.VideosJson : null,
                x.Amount, x.Status, x.AdminNote, x.CreatedAt, x.UpdatedAt
            })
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
            .Select(x => new { x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing!.Title, PropertyReference = x.PropertyListing!.ReferenceId, x.PreferredDate, x.PreferredTime, x.Status, x.PaymentStatus, x.MeetupLocation, x.MeetupMapUrl, x.PickupInstructions, x.MeetupDate, x.MeetupTime, MapAddress = x.PaymentStatus == "Payment Approved" && x.Status == "Confirmed" ? x.PropertyListing!.Address : null, MapLocality = x.PaymentStatus == "Payment Approved" && x.Status == "Confirmed" ? x.PropertyListing!.Locality : null, MapCity = x.PaymentStatus == "Payment Approved" && x.Status == "Confirmed" ? x.PropertyListing!.City : null, MapPinCode = x.PaymentStatus == "Payment Approved" && x.Status == "Confirmed" ? x.PropertyListing!.PinCode : null, x.CreatedAt })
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
            .Select(x => new { x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing!.Title, PropertyReference = x.PropertyListing!.ReferenceId, x.Name, Phone = x.PaymentStatus == "Payment Approved" && x.AssignedAgentFirebaseUid == uid ? x.Phone : null, x.PreferredDate, x.PreferredTime, x.Status, x.PaymentStatus, x.MeetupLocation, x.MeetupMapUrl, x.PickupInstructions, x.MeetupDate, x.MeetupTime, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpGet("admin/properties")]
    public async Task<IActionResult> AdminProperties([FromQuery] int page = 1, [FromQuery] int pageSize = 25,
        [FromQuery] string? status = null, [FromQuery] string? search = null)
    {
        if (!IsAdmin) return Forbid();
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 10, 200);
        var query = from p in db.PropertyListings.AsNoTracking()
                    join u in db.MarketplaceUsers.AsNoTracking() on p.OwnerFirebaseUid equals u.FirebaseUid into owners
                    from owner in owners.DefaultIfEmpty()
                    select new { p.Id, p.ReferenceId, p.Title, p.PropertyType, p.ListingType, p.RentPeriod, p.ListedByType, p.Price,
                        p.LandArea, p.LandAreaUnit, p.City, p.Locality, p.Address, p.PinCode, p.ContactPhone, p.Status, p.CreatedAt,
                        p.ImagesJson, p.VideosJson, p.AiVisualizationImagesJson, p.Description,
                        OwnerName = owner == null ? "Unknown owner" : owner.DisplayName, OwnerPhone = p.ContactPhone };
        if (!string.IsNullOrWhiteSpace(status) && status != "All") query = query.Where(x => x.Status == status);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x => x.Title.ToLower().Contains(term) || x.ReferenceId.ToLower().Contains(term) ||
                x.OwnerName.ToLower().Contains(term) || x.OwnerPhone.Contains(term) || x.City.ToLower().Contains(term) || x.Locality.ToLower().Contains(term));
        }
        var totalCount = await query.CountAsync();
        var statusCounts = await db.PropertyListings.AsNoTracking().GroupBy(x => x.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Status, x => x.Count);
        var items = await query.OrderByDescending(x => x.CreatedAt).ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        return Ok(new { items, page, pageSize, totalCount, totalPages = (int)Math.Ceiling(totalCount / (double)pageSize), statusCounts });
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
                x.AssignedAgentFirebaseUid, AssignedAgentName = db.MarketplaceUsers.Where(u => u.FirebaseUid == x.AssignedAgentFirebaseUid).Select(u => u.DisplayName).FirstOrDefault(),
                x.Name, x.Phone, x.PreferredDate, x.PreferredTime, x.Status, x.PaymentStatus, x.MeetupLocation, x.MeetupMapUrl, x.PickupInstructions, x.MeetupDate, x.MeetupTime, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpGet("admin/property-agents")]
    public async Task<IActionResult> AdminPropertyAgents()
    {
        if (!IsAdmin) return Forbid();
        var agents = await db.MarketplaceUsers.AsNoTracking()
            .Where(u => u.Roles.Any(r => r.Role == "Seller" || r.Role == "Agent") && db.PropertyListings.Any(p => p.OwnerFirebaseUid == u.FirebaseUid && p.ListedByType == "Agent"))
            .OrderBy(u => u.DisplayName)
            .Select(u => new { firebaseUid = u.FirebaseUid, name = u.DisplayName, phone = u.Phone })
            .ToListAsync();
        return Ok(agents);
    }

    [HttpPut("admin/property-visits/{id:int}/assignment")]
    public async Task<IActionResult> AssignPropertyVisit(int id, [FromBody] AssignPropertyVisitDto dto)
    {
        if (!IsAdmin) return Forbid();
        var item = await db.PropertyVisits.FindAsync(id);
        if (item == null) return NotFound();
        if (item.PaymentStatus != "Payment Approved")
            return BadRequest("Approve the property visit payment before assigning a visiting agent.");
        if (!string.IsNullOrWhiteSpace(dto.AgentFirebaseUid))
        {
            var isAgent = await db.MarketplaceUsers.AnyAsync(u => u.FirebaseUid == dto.AgentFirebaseUid && u.Roles.Any(r => r.Role == "Seller" || r.Role == "Agent") && db.PropertyListings.Any(p => p.OwnerFirebaseUid == u.FirebaseUid && p.ListedByType == "Agent"));
            if (!isAgent) return BadRequest("Select a valid Saha-yak agent.");
            item.AssignedAgentFirebaseUid = dto.AgentFirebaseUid;
        }
        else item.AssignedAgentFirebaseUid = null;
        AddAdminActivity("Assigned property visit", "PropertyVisit", id.ToString(),
            string.IsNullOrWhiteSpace(dto.AgentFirebaseUid) ? $"Property visit #{id} retained by admin" : $"Property visit #{id} assigned to agent {dto.AgentFirebaseUid}");
        await db.SaveChangesAsync();
        var agentName = string.IsNullOrWhiteSpace(item.AssignedAgentFirebaseUid) ? null :
            await db.MarketplaceUsers.Where(u => u.FirebaseUid == item.AssignedAgentFirebaseUid).Select(u => u.DisplayName).FirstOrDefaultAsync();
        return Ok(new { item.Id, item.AssignedAgentFirebaseUid, assignedAgentName = agentName });
    }

    [HttpGet("agent/property-visits")]
    public async Task<IActionResult> AgentPropertyVisits()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var isAgent = await db.MarketplaceUserRoles.AnyAsync(r => r.User!.FirebaseUid == uid && (r.Role == "Seller" || r.Role == "Agent"));
        if (!isAgent) return Forbid();
        var rows = await db.PropertyVisits.AsNoTracking()
            .Where(x => x.PaymentStatus == "Payment Approved" && (x.AssignedAgentFirebaseUid == uid || (x.AssignedAgentFirebaseUid == null && x.PropertyListing!.OwnerFirebaseUid == uid)))
            .OrderByDescending(x => x.CreatedAt).Take(150)
            .Select(x => new {
                x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing!.Title,
                PropertyReference = x.PropertyListing!.ReferenceId, x.Name,
                Phone = x.AssignedAgentFirebaseUid == uid ? x.Phone : null,
                IsAssignedToMe = x.AssignedAgentFirebaseUid == uid,
                AssignedAgentFirebaseUid = x.AssignedAgentFirebaseUid,
                x.PreferredDate, x.PreferredTime, x.Status, x.PaymentStatus,
                x.MeetupLocation, x.MeetupMapUrl, x.PickupInstructions, x.MeetupDate, x.MeetupTime, x.CreatedAt
            }).ToListAsync();
        return Ok(rows);
    }

    [HttpGet("agent/property-unlocks")]
    public async Task<IActionResult> AgentPropertyUnlocks()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var isAgent = await db.MarketplaceUserRoles.AnyAsync(r => r.User!.FirebaseUid == uid && (r.Role == "Seller" || r.Role == "Agent"));
        if (!isAgent) return Forbid();
        var rows = await db.PropertyPayments.AsNoTracking()
            .Where(x => x.Purpose == "Unlock" && x.Status == "Approved" && x.PropertyListing!.OwnerFirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt).Take(150)
            .Select(x => new {
                x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing.Title,
                PropertyReference = x.PropertyListing.ReferenceId, x.CustomerName,
                CustomerPhone = (string?)null, x.Amount, x.Status, x.CreatedAt
            }).ToListAsync();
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

    [HttpPut("admin/property-visits/{id:int}/payment-status")]
    public async Task<IActionResult> UpdateAdminPropertyVisitPaymentStatus(int id, [FromBody] AdminPropertyActivityStatusDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!new[] { "Payment Pending", "Payment Approved", "Payment Rejected" }.Contains(dto.Status))
            return BadRequest("Unsupported property visit payment status.");
        var item = await db.PropertyVisits.FindAsync(id);
        if (item == null) return NotFound();
        item.PaymentStatus = dto.Status;
        AddAdminActivity("Updated property visit payment", "PropertyVisit", id.ToString(), $"Property visit #{id} payment changed to {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.PaymentStatus });
    }

    [HttpPut("admin/property-visits/{id:int}/coordination")]
    public async Task<IActionResult> UpdateAdminPropertyVisitCoordination(int id, [FromBody] AdminPropertyVisitCoordinationDto dto)
    {
        if (!IsAdmin) return Forbid();
        var item = await db.PropertyVisits.FindAsync(id);
        if (item == null) return NotFound();
        if (item.PaymentStatus != "Payment Approved")
            return BadRequest("Approve the separate ₹499 property visit payment before adding meetup details.");
        if (string.IsNullOrWhiteSpace(dto.MeetupLocation) || string.IsNullOrWhiteSpace(dto.PickupInstructions) ||
            dto.MeetupDate == null || string.IsNullOrWhiteSpace(dto.MeetupTime))
            return BadRequest("Meetup location, pickup instructions, confirmed date and time are required.");
        if (!string.IsNullOrWhiteSpace(dto.MeetupMapUrl) &&
            (!Uri.TryCreate(dto.MeetupMapUrl, UriKind.Absolute, out var mapUri) || (mapUri.Scheme != Uri.UriSchemeHttps && mapUri.Scheme != Uri.UriSchemeHttp)))
            return BadRequest("Enter a valid Google Maps or map link.");
        item.MeetupLocation = dto.MeetupLocation.Trim();
        item.MeetupMapUrl = string.IsNullOrWhiteSpace(dto.MeetupMapUrl) ? null : dto.MeetupMapUrl.Trim();
        item.PickupInstructions = dto.PickupInstructions.Trim();
        item.MeetupDate = DateTime.SpecifyKind(dto.MeetupDate.Value.Date, DateTimeKind.Utc);
        item.MeetupTime = dto.MeetupTime.Trim();
        AddAdminActivity("Updated property visit meetup", "PropertyVisit", id.ToString(), $"Meetup and pickup details updated for property visit #{id}");
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.MeetupLocation, item.MeetupMapUrl, item.PickupInstructions, item.MeetupDate, item.MeetupTime });
    }

    [HttpPut("admin/property-visits/{id:int}/status")]
    public async Task<IActionResult> UpdateAdminPropertyVisitStatus(int id, [FromBody] AdminPropertyActivityStatusDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!new[] { "Requested", "Confirmed", "Completed", "Cancelled" }.Contains(dto.Status)) return BadRequest("Unsupported visit status.");
        var item = await db.PropertyVisits.FindAsync(id);
        if (item == null) return NotFound();
        if ((dto.Status == "Confirmed" || dto.Status == "Completed") && item.PaymentStatus != "Payment Approved")
            return BadRequest("Approve the separate ₹499 property visit payment before confirming or completing this visit.");
        if (dto.Status == "Confirmed" && (string.IsNullOrWhiteSpace(item.MeetupLocation) || item.MeetupDate == null || string.IsNullOrWhiteSpace(item.MeetupTime) || string.IsNullOrWhiteSpace(item.PickupInstructions)))
            return BadRequest("Add the meetup location, pickup instructions, confirmed date and time before confirming this visit.");
        item.Status = dto.Status;
        AddAdminActivity("Updated property visit", "PropertyVisit", id.ToString(), $"Property visit #{id} changed to {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.Status });
    }
}

public class ProviderAvailabilityDto { public bool IsAvailable { get; set; } }


public class AdminPropertyActivityStatusDto { public string Status { get; set; } = string.Empty; }

public class AdminPropertyVisitCoordinationDto
{
    [Required, MaxLength(300)] public string MeetupLocation { get; set; } = string.Empty;
    [MaxLength(1000)] public string? MeetupMapUrl { get; set; }
    [Required, MaxLength(1000)] public string PickupInstructions { get; set; } = string.Empty;
    public DateTime? MeetupDate { get; set; }
    [Required, MaxLength(40)] public string MeetupTime { get; set; } = string.Empty;
}

public class AssignPropertyVisitDto { public string? AgentFirebaseUid { get; set; } }
