using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/marketplace")]
public class MarketplaceController(SahayakContext db) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

    [HttpGet("categories")]
    public async Task<IActionResult> Categories() =>
        Ok(await db.ServiceCategories.AsNoTracking().OrderBy(x => x.Id)
            .Select(x => new { x.Id, x.Name, x.Icon }).ToListAsync());

    [Authorize]
    [HttpGet("users/me")]
    public async Task<IActionResult> MyProfile()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var user = await db.MarketplaceUsers.AsNoTracking().Include(x => x.Roles)
            .SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (user == null) return NotFound();
        return Ok(new { user.Id, user.FirebaseUid, user.Phone, user.DisplayName, user.PreferredLanguage, Roles = user.Roles.Select(x => x.Role).ToList() });
    }

    [Authorize]
    [HttpPost("users")]
    public async Task<IActionResult> UpsertUser(UpsertMarketplaceUserDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var user = await db.MarketplaceUsers.Include(x => x.Roles).SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (user == null) { user = new MarketplaceUser { FirebaseUid = uid }; db.MarketplaceUsers.Add(user); }
        var verifiedPhone = User.FindFirst("phone_number")?.Value;
        if (string.IsNullOrWhiteSpace(verifiedPhone) ||
            !string.Equals(verifiedPhone, dto.Phone, StringComparison.Ordinal))
            return BadRequest("The profile phone number must match the Firebase-verified phone number.");
        user.Phone = verifiedPhone;
        user.DisplayName = dto.DisplayName;
        user.PreferredLanguage = dto.PreferredLanguage == "kn" ? "kn" : "en";
        user.UpdatedAt = DateTime.UtcNow;
        var allowed = new[] { "Customer", "Provider", "Buyer", "Seller", "Agent" };
        foreach (var role in dto.Roles.Distinct(StringComparer.OrdinalIgnoreCase))
            if (allowed.Contains(role, StringComparer.OrdinalIgnoreCase) && !user.Roles.Any(x => x.Role.Equals(role, StringComparison.OrdinalIgnoreCase)))
                user.Roles.Add(new MarketplaceUserRole { Role = role });
        if (user.Roles.Any(x => x.Role == "Provider") && !await db.ServiceProviderProfiles.AnyAsync(x => x.FirebaseUid == uid))
            db.ServiceProviderProfiles.Add(new ServiceProviderProfile { FirebaseUid = uid, DisplayName = user.DisplayName, PrimaryCategory = "Unassigned" });
        await db.SaveChangesAsync();
        return Ok(new { user.Id, user.FirebaseUid, user.Phone, user.DisplayName, Roles = user.Roles.Select(x => x.Role) });
    }

    [Authorize]
    [HttpPost("providers")]
    public async Task<IActionResult> UpsertProvider(UpsertProviderDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var hasProviderRole = await db.MarketplaceUserRoles.AnyAsync(x => x.User.FirebaseUid == uid && x.Role == "Provider");
        if (!hasProviderRole) return Forbid();
        var p = await db.ServiceProviderProfiles.SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (p == null) { p = new ServiceProviderProfile { FirebaseUid = uid }; db.ServiceProviderProfiles.Add(p); }
        p.DisplayName = dto.DisplayName;
        p.PrimaryCategory = dto.PrimaryCategory;
        p.ServiceAreasJson = System.Text.Json.JsonSerializer.Serialize(dto.ServiceAreas);
        p.Bio = dto.Bio ?? "";
        p.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { p.Id, p.VerificationStatus, p.Status });
    }

    [HttpGet("properties")]
    public async Task<IActionResult> Properties([FromQuery] string? city, [FromQuery] string? type,
        [FromQuery] string? listingType, [FromQuery] decimal? minPrice, [FromQuery] decimal? maxPrice)
    {
        var q = db.PropertyListings.AsNoTracking().Where(x => x.Status == "Published");
        if (!string.IsNullOrWhiteSpace(city)) q = q.Where(x => x.City.ToLower().Contains(city.ToLower()));
        if (!string.IsNullOrWhiteSpace(type)) q = q.Where(x => x.PropertyType == type);
        if (!string.IsNullOrWhiteSpace(listingType)) q = q.Where(x => x.ListingType == listingType);
        if (minPrice.HasValue) q = q.Where(x => x.Price >= minPrice.Value);
        if (maxPrice.HasValue) q = q.Where(x => x.Price <= maxPrice.Value);
        return Ok(await q.OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync());
    }

    [Authorize]
    [HttpGet("properties/mine")]
    public async Task<IActionResult> MyProperties()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var listings = await db.PropertyListings.AsNoTracking()
            .Where(x => x.OwnerFirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt)
            .Take(100)
            .ToListAsync();
        return Ok(listings);
    }

    [HttpGet("properties/{id:int}")]
    public async Task<IActionResult> Property(int id)
    {
        var p = await db.PropertyListings.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id && x.Status == "Published");
        return p == null ? NotFound() : Ok(p);
    }

    [Authorize]
    [HttpPost("properties")]
    public async Task<IActionResult> CreateProperty(CreatePropertyDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var canListProperty = await db.MarketplaceUserRoles.AnyAsync(x =>
            x.User.FirebaseUid == uid && (x.Role == "Seller" || x.Role == "Agent"));
        if (!canListProperty) return Forbid();
        var p = new PropertyListing
        {
            ReferenceId = "SH-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            OwnerFirebaseUid = uid,
            Title = dto.Title,
            PropertyType = dto.PropertyType,
            ListingType = dto.ListingType,
            Description = dto.Description ?? "",
            Price = dto.Price,
            LandArea = dto.LandArea,
            LandAreaUnit = dto.LandAreaUnit,
            City = dto.City,
            Locality = dto.Locality,
            Address = dto.Address ?? "",
            PinCode = dto.PinCode ?? "",
            Latitude = dto.Latitude,
            Longitude = dto.Longitude,
            ContactPhone = dto.ContactPhone,
            ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls),
            Status = "Pending"
        };
        db.PropertyListings.Add(p);
        await db.SaveChangesAsync();
        return Created("/api/marketplace/properties/" + p.Id, new { p.Id, p.ReferenceId, p.Status });
    }


    [Authorize]
    [HttpPut("properties/{id:int}/moderation")]
    public async Task<IActionResult> ModerateProperty(int id, ModeratePropertyDto dto)
    {
        if (!User.HasClaim("admin", "true")) return Forbid();
        var listing = await db.PropertyListings.FindAsync(id);
        if (listing == null) return NotFound();
        if (dto.Status != "Published" && dto.Status != "Rejected" && dto.Status != "NeedsChanges") return BadRequest("Unsupported moderation status.");
        listing.Status = dto.Status;
        listing.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { listing.Id, listing.ReferenceId, listing.Status, listing.UpdatedAt });
    }

    [Authorize]
    [HttpPost("properties/{id:int}/enquiries")]
    public async Task<IActionResult> Enquiry(int id, PropertyEnquiryDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        if (!await db.PropertyListings.AnyAsync(x => x.Id == id && x.Status == "Published")) return NotFound();
        var e = new PropertyEnquiry { PropertyListingId = id, EnquirerFirebaseUid = uid, Name = dto.Name, Phone = dto.Phone, Message = dto.Message ?? "" };
        db.PropertyEnquiries.Add(e);
        await db.SaveChangesAsync();
        return Ok(new { e.Id, e.Status, e.CreatedAt });
    }

    [Authorize]
    [HttpPost("properties/{id:int}/visits")]
    public async Task<IActionResult> Visit(int id, PropertyVisitDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        if (!await db.PropertyListings.AnyAsync(x => x.Id == id && x.Status == "Published")) return NotFound();
        var v = new PropertyVisit
        {
            PropertyListingId = id,
            VisitorFirebaseUid = uid,
            Name = dto.Name,
            Phone = dto.Phone,
            PreferredDate = DateTime.SpecifyKind(dto.PreferredDate, DateTimeKind.Utc),
            PreferredTime = dto.PreferredTime
        };
        db.PropertyVisits.Add(v);
        await db.SaveChangesAsync();
        return Ok(new { v.Id, v.Status, v.CreatedAt });
    }
}

public class UpsertMarketplaceUserDto
{
    [Required, MaxLength(20)] public string Phone { get; set; } = "";
    [Required, MaxLength(120)] public string DisplayName { get; set; } = "";
    public string PreferredLanguage { get; set; } = "en";
    public List<string> Roles { get; set; } = new();
}
public class UpsertProviderDto
{
    [Required, MaxLength(120)] public string DisplayName { get; set; } = "";
    [Required, MaxLength(100)] public string PrimaryCategory { get; set; } = "";
    public List<string> ServiceAreas { get; set; } = new();
    [MaxLength(1000)] public string? Bio { get; set; }
}
public class CreatePropertyDto
{
    [Required, MaxLength(160)] public string Title { get; set; } = "";
    [Required, MaxLength(40)] public string PropertyType { get; set; } = "";
    [Required, MaxLength(20)] public string ListingType { get; set; } = "Sale";
    [MaxLength(3000)] public string? Description { get; set; }
    [Range(0, 999999999999)] public decimal Price { get; set; }
    public decimal? LandArea { get; set; }
    public string? LandAreaUnit { get; set; }
    [Required, MaxLength(100)] public string City { get; set; } = "";
    [Required, MaxLength(120)] public string Locality { get; set; } = "";
    public string? Address { get; set; }
    public string? PinCode { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    [Required, MaxLength(20)] public string ContactPhone { get; set; } = "";
    public List<string> ImageUrls { get; set; } = new();
}
public class PropertyEnquiryDto
{
    [Required, MaxLength(120)] public string Name { get; set; } = "";
    [Required, MaxLength(20)] public string Phone { get; set; } = "";
    [MaxLength(1500)] public string? Message { get; set; }
}
public class PropertyVisitDto
{
    [Required, MaxLength(120)] public string Name { get; set; } = "";
    [Required, MaxLength(20)] public string Phone { get; set; } = "";
    public DateTime PreferredDate { get; set; }
    [Required, MaxLength(40)] public string PreferredTime { get; set; } = "";
}

public class ModeratePropertyDto { [Required] public string Status { get; set; } = ""; }
