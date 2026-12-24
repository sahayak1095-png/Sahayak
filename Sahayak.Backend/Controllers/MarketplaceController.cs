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
[Route("api/marketplace")]
public class MarketplaceController(SahayakContext db, IAdminNotifier adminNotifier) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    private bool IsAdmin => User.HasClaim("admin", "true");

    private void AddAdminActivity(string action, string entityType, string entityId, string summary)
    {
        var actor = FirebaseUid;
        if (string.IsNullOrWhiteSpace(actor)) return;
        db.AdminActivityLogs.Add(new AdminActivityLog
        {
            ActorFirebaseUid = actor,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            Summary = summary,
            CreatedAt = DateTime.UtcNow
        });
    }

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
        return Ok(new { user.Id, user.FirebaseUid, user.Phone, user.DisplayName, user.PreferredLanguage, Roles = user.Roles.Select(x => x.Role).ToList(), SavedAddress = string.IsNullOrWhiteSpace(user.SavedAddressJson) ? null : System.Text.Json.JsonSerializer.Deserialize<SavedAddressDto>(user.SavedAddressJson) });
    }

    [Authorize]
    [HttpPost("users")]
    public async Task<IActionResult> UpsertUser(UpsertMarketplaceUserDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var user = await db.MarketplaceUsers.Include(x => x.Roles).SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        var isNewCustomer = user == null;
        if (user == null) { user = new MarketplaceUser { FirebaseUid = uid }; db.MarketplaceUsers.Add(user); }
        var verifiedPhone = User.FindFirst("phone_number")?.Value ?? User.FindFirst(ClaimTypes.MobilePhone)?.Value;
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
        if (isNewCustomer)
        {
            db.AdminNotifications.Add(new AdminNotification { Title = "New customer registration", Message = $"{user.DisplayName} registered on Saha-yak with mobile {user.Phone}.", Type = "UserRegistration", RelatedEntityId = user.Id, ReferenceId = user.Phone, CreatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
            await adminNotifier.SendAsync("New customer registration", $"{user.DisplayName} registered on Saha-yak with mobile {user.Phone}.", user.Phone);
        }
        return Ok(new { user.Id, user.FirebaseUid, user.Phone, user.DisplayName, Roles = user.Roles.Select(x => x.Role) });
    }


    [Authorize]
    [HttpPut("users/me/address")]
    public async Task<IActionResult> SaveMyAddress(SavedAddressDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        if (string.IsNullOrWhiteSpace(dto.FormattedAddress) || string.IsNullOrWhiteSpace(dto.City))
            return BadRequest("A full address and city are required.");
        if (dto.FormattedAddress.Length > 1000 || dto.City.Length > 120 || (dto.Postcode?.Length ?? 0) > 20)
            return BadRequest("Address fields exceed the allowed length.");
        var user = await db.MarketplaceUsers.SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (user == null) return NotFound("Create your Saha-yak profile before saving an address.");
        user.SavedAddressJson = System.Text.Json.JsonSerializer.Serialize(dto);
        user.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { savedAddress = dto, user.UpdatedAt });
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
        if (p.Status == "Suspended") return Forbid();
        p.DisplayName = dto.DisplayName;
        p.PrimaryCategory = dto.PrimaryCategory;
        p.ServiceAreasJson = System.Text.Json.JsonSerializer.Serialize(dto.ServiceAreas);
        p.Bio = dto.Bio ?? "";
        p.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { p.Id, p.VerificationStatus, p.Status });
    }

    // Admin-only seller and provider management. The admin custom claim is issued by trusted Firebase administration.
    [Authorize]
    [HttpGet("admin/sellers")]
    public async Task<IActionResult> AdminSellers([FromQuery] string? status, [FromQuery] string? search)
    {
        if (!IsAdmin) return Forbid();
        var q = db.MarketplaceUsers.AsNoTracking().Include(u => u.Roles).Where(u => u.Roles.Any(r => r.Role == "Seller" || r.Role == "Agent"));
        if (!string.IsNullOrWhiteSpace(status) && status != "All")
            q = q.Where(u => u.SellerVerificationStatus == status || u.SellerStatus == status);
        if (!string.IsNullOrWhiteSpace(search))
            q = q.Where(u => u.DisplayName.ToLower().Contains(search.ToLower()) || u.Phone.Contains(search));
        var users = await q.OrderByDescending(u => u.CreatedAt).Take(200).ToListAsync();
        var uids = users.Select(u => u.FirebaseUid).ToList();
        var counts = await db.PropertyListings.AsNoTracking().Where(p => uids.Contains(p.OwnerFirebaseUid))
            .GroupBy(p => p.OwnerFirebaseUid).Select(g => new { Uid = g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Uid, x => x.Count);
        return Ok(users.Select(u => new { u.Id, u.FirebaseUid, u.DisplayName, u.Phone, Roles = u.Roles.Select(r => r.Role), VerificationStatus = u.SellerVerificationStatus, Status = u.SellerStatus, ListingCount = counts.GetValueOrDefault(u.FirebaseUid), u.CreatedAt, u.UpdatedAt }));
    }

    [Authorize]
    [HttpPut("admin/sellers/{uid}/moderation")]
    public async Task<IActionResult> ModerateSeller(string uid, ModerateMarketplaceAccountDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!ValidModeration(dto)) return BadRequest("Unsupported verification or account status.");
        var user = await db.MarketplaceUsers.Include(u => u.Roles)
            .SingleOrDefaultAsync(u => u.FirebaseUid == uid && u.Roles.Any(r => r.Role == "Seller" || r.Role == "Agent"));
        if (user == null) return NotFound();
        user.SellerVerificationStatus = dto.VerificationStatus;
        user.SellerStatus = dto.Status;
        user.UpdatedAt = DateTime.UtcNow;
        AddAdminActivity("Moderated seller", "MarketplaceUser", uid, $"Seller {user.DisplayName}: verification {dto.VerificationStatus}, account {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { user.FirebaseUid, user.SellerVerificationStatus, user.SellerStatus, user.UpdatedAt });
    }

    [Authorize]
    [HttpGet("admin/providers")]
    public async Task<IActionResult> AdminProviders([FromQuery] string? status, [FromQuery] string? search, [FromQuery] string? category)
    {
        if (!IsAdmin) return Forbid();
        var q = from p in db.ServiceProviderProfiles.AsNoTracking()
                join u in db.MarketplaceUsers.AsNoTracking() on p.FirebaseUid equals u.FirebaseUid
                where u.Roles.Any(r => r.Role == "Provider")
                select new { Profile = p, User = u };
        if (!string.IsNullOrWhiteSpace(status) && status != "All")
            q = q.Where(x => x.Profile.VerificationStatus == status || x.Profile.Status == status);
        if (!string.IsNullOrWhiteSpace(category) && category != "All")
            q = q.Where(x => x.Profile.PrimaryCategory == category);
        if (!string.IsNullOrWhiteSpace(search))
            q = q.Where(x => x.Profile.DisplayName.ToLower().Contains(search.ToLower()) ||
                x.User.Phone.Contains(search) || x.Profile.PrimaryCategory.ToLower().Contains(search.ToLower()));
        var items = await q.OrderByDescending(x => x.Profile.CreatedAt).Take(200)
            .Select(x => new { x.Profile.Id, x.Profile.FirebaseUid, x.Profile.DisplayName, x.User.Phone, x.Profile.PrimaryCategory, x.Profile.ServiceAreasJson, x.Profile.Bio, VerificationStatus = x.Profile.VerificationStatus, Status = x.Profile.Status, IsAvailable = x.Profile.IsAvailable, x.Profile.CreatedAt, x.Profile.UpdatedAt })
            .ToListAsync();
        return Ok(items);
    }

    [Authorize]
    [HttpPut("admin/providers/{uid}/moderation")]
    public async Task<IActionResult> ModerateProvider(string uid, ModerateMarketplaceAccountDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!ValidModeration(dto)) return BadRequest("Unsupported verification or account status.");
        var profile = await db.ServiceProviderProfiles.SingleOrDefaultAsync(p =>
            p.FirebaseUid == uid && db.MarketplaceUserRoles.Any(r => r.User.FirebaseUid == uid && r.Role == "Provider"));
        if (profile == null) return NotFound();
        profile.VerificationStatus = dto.VerificationStatus;
        profile.Status = dto.Status;
        profile.UpdatedAt = DateTime.UtcNow;
        AddAdminActivity("Moderated provider", "ServiceProviderProfile", uid, $"Provider {profile.DisplayName}: verification {dto.VerificationStatus}, account {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { profile.FirebaseUid, profile.VerificationStatus, profile.Status, profile.UpdatedAt });
    }

    private static bool ValidModeration(ModerateMarketplaceAccountDto dto) =>
        new[] { "Pending", "Verified", "Rejected" }.Contains(dto.VerificationStatus) &&
        new[] { "Active", "Suspended" }.Contains(dto.Status);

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
        return Ok(await q.OrderByDescending(x => x.CreatedAt).Take(100)
            .Select(x => new { x.Id, x.ReferenceId, x.Title, x.PropertyType, x.ListingType, x.Description, x.Price, x.LandArea, x.LandAreaUnit, x.City, x.Locality, x.ImagesJson, x.VideosJson, Status = x.Status, x.CreatedAt })
            .ToListAsync());
    }

    [Authorize]
    [HttpGet("properties/mine")]
    public async Task<IActionResult> MyProperties()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var listings = await db.PropertyListings.AsNoTracking()
            .Where(x => x.OwnerFirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync();
        return Ok(listings);
    }

    [HttpGet("properties/{id:int}")]
    public async Task<IActionResult> Property(int id)
    {
        var p = await db.PropertyListings.AsNoTracking().Where(x => x.Id == id && x.Status == "Published")
            .Select(x => new { x.Id, x.ReferenceId, x.Title, x.PropertyType, x.ListingType, x.Description, x.Price, x.LandArea, x.LandAreaUnit, x.City, x.Locality, x.ImagesJson, x.VideosJson, x.CreatedAt })
            .SingleOrDefaultAsync();
        return p == null ? NotFound() : Ok(p);
    }

    [Authorize]
    [HttpPost("properties")]
    public async Task<IActionResult> CreateProperty(CreatePropertyDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var owner = await db.MarketplaceUsers.SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        var canListProperty = await db.MarketplaceUserRoles.AnyAsync(x =>
            x.User.FirebaseUid == uid && (x.Role == "Seller" || x.Role == "Agent"));
        if (!canListProperty) return Forbid();
        if (owner == null || owner.SellerVerificationStatus != "Verified" || owner.SellerStatus != "Active")
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your Seller or Agent account must be verified and active before you can submit a property listing." });
        if (dto.Videos is { Count: > 4 }) return BadRequest("You can add up to 4 property videos.");
        if (dto.Videos?.Any(v => string.IsNullOrWhiteSpace(v.Url) || string.IsNullOrWhiteSpace(v.ThumbnailUrl) ||
            !Uri.TryCreate(v.Url, UriKind.Absolute, out var videoUri) || videoUri.Scheme != Uri.UriSchemeHttps ||
            !Uri.TryCreate(v.ThumbnailUrl, UriKind.Absolute, out var thumbnailUri) || thumbnailUri.Scheme != Uri.UriSchemeHttps) == true)
            return BadRequest("Each video must include a valid secure video URL and thumbnail URL.");
        var p = new PropertyListing
        {
            ReferenceId = "SH-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            OwnerFirebaseUid = uid, Title = dto.Title, PropertyType = dto.PropertyType, ListingType = dto.ListingType,
            Description = dto.Description ?? "", Price = dto.Price, LandArea = dto.LandArea, LandAreaUnit = dto.LandAreaUnit,
            City = dto.City, Locality = dto.Locality, Address = dto.Address ?? "", PinCode = dto.PinCode ?? "",
            Latitude = dto.Latitude, Longitude = dto.Longitude, ContactPhone = dto.ContactPhone,
            ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls),
            VideosJson = System.Text.Json.JsonSerializer.Serialize(dto.Videos ?? new List<PropertyVideoDto>()), Status = "Pending"
        };
        db.PropertyListings.Add(p);
        await db.SaveChangesAsync();
        return Created("/api/marketplace/properties/" + p.Id, new { p.Id, p.ReferenceId, p.Status });
    }

    [Authorize]
    [HttpPost("admin/properties")]
    public async Task<IActionResult> CreateAdminProperty(CreatePropertyDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        if (!IsAdmin) return Forbid();
        if (dto.Price <= 0 || string.IsNullOrWhiteSpace(dto.ContactPhone) ||
            string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.City) ||
            string.IsNullOrWhiteSpace(dto.Locality)) return BadRequest("Complete the required property details.");
        if (dto.Videos is { Count: > 4 }) return BadRequest("You can add up to 4 property videos.");
        var status = string.IsNullOrWhiteSpace(dto.Status) ? "Published" : dto.Status;
        if (status != "Published" && status != "Pending") return BadRequest("Status must be Published or Pending.");
        var p = new PropertyListing
        {
            ReferenceId = "SH-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            OwnerFirebaseUid = uid, Title = dto.Title, PropertyType = dto.PropertyType, ListingType = dto.ListingType,
            Description = dto.Description ?? "", Price = dto.Price, LandArea = dto.LandArea, LandAreaUnit = dto.LandAreaUnit,
            City = dto.City, Locality = dto.Locality, Address = dto.Address ?? "", PinCode = dto.PinCode ?? "",
            Latitude = dto.Latitude, Longitude = dto.Longitude, ContactPhone = dto.ContactPhone,
            ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls ?? new List<string>()),
            VideosJson = System.Text.Json.JsonSerializer.Serialize(dto.Videos ?? new List<PropertyVideoDto>()), Status = status
        };
        db.PropertyListings.Add(p);
        AddAdminActivity("Created property listing", "PropertyListing", p.ReferenceId, $"Admin created {p.Title} ({status})");
        await db.SaveChangesAsync();
        return Created("/api/marketplace/properties/" + p.Id, new { p.Id, p.ReferenceId, p.Status });
    }

    [Authorize]
    [HttpPut("properties/{id:int}/moderation")]
    public async Task<IActionResult> ModerateProperty(int id, ModeratePropertyDto dto)
    {
        if (!IsAdmin) return Forbid();
        var listing = await db.PropertyListings.FindAsync(id);
        if (listing == null) return NotFound();
        if (dto.Status != "Published" && dto.Status != "Rejected" && dto.Status != "NeedsChanges") return BadRequest("Unsupported moderation status.");
        listing.Status = dto.Status;
        listing.UpdatedAt = DateTime.UtcNow;
        AddAdminActivity("Moderated property", "PropertyListing", listing.Id.ToString(), $"Property {listing.ReferenceId} changed to {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { listing.Id, listing.ReferenceId, listing.Status, listing.UpdatedAt });
    }

    [Authorize]
    [HttpPost("properties/{id:int}/enquiries")]
    public async Task<IActionResult> Enquiry(int id, PropertyEnquiryDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var verifiedPhone = User.FindFirst("phone_number")?.Value;
        var verifiedDigits = new string((verifiedPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        var suppliedDigits = new string((dto.Phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (verifiedDigits.Length < 10 || suppliedDigits.Length < 10 ||
            !verifiedDigits.EndsWith(suppliedDigits[^10..], StringComparison.Ordinal))
            return BadRequest("The contact number must match the Firebase-verified mobile number.");
        if (!await db.PropertyListings.AnyAsync(x => x.Id == id && x.Status == "Published")) return NotFound();
        var listing = await db.PropertyListings.AsNoTracking().SingleAsync(x => x.Id == id);
        var e = new PropertyEnquiry { PropertyListingId = id, EnquirerFirebaseUid = uid, Name = dto.Name, Phone = verifiedPhone!, Message = dto.Message ?? "" };
        db.PropertyEnquiries.Add(e);
        await db.SaveChangesAsync();
        db.AdminNotifications.Add(new AdminNotification { Title = "New property enquiry", Message = $"{e.Name} enquired about {listing.Title} ({listing.ReferenceId}).", Type = "PropertyEnquiry", RelatedEntityId = e.Id, ReferenceId = listing.ReferenceId, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await adminNotifier.SendAsync("New property enquiry", $"{e.Name} enquired about {listing.Title}.", listing.ReferenceId);
        return Ok(new { e.Id, e.Status, e.CreatedAt });
    }

    [Authorize]
    [HttpPost("properties/{id:int}/visits")]
    public async Task<IActionResult> Visit(int id, PropertyVisitDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var verifiedPhone = User.FindFirst("phone_number")?.Value;
        var verifiedDigits = new string((verifiedPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        var suppliedDigits = new string((dto.Phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (verifiedDigits.Length < 10 || suppliedDigits.Length < 10 ||
            !verifiedDigits.EndsWith(suppliedDigits[^10..], StringComparison.Ordinal))
            return BadRequest("The contact number must match the Firebase-verified mobile number.");
        if (!await db.PropertyListings.AnyAsync(x => x.Id == id && x.Status == "Published")) return NotFound();
        var listing = await db.PropertyListings.AsNoTracking().SingleAsync(x => x.Id == id);
        var v = new PropertyVisit
        {
            PropertyListingId = id, VisitorFirebaseUid = uid, Name = dto.Name, Phone = verifiedPhone!,
            PreferredDate = DateTime.SpecifyKind(dto.PreferredDate, DateTimeKind.Utc), PreferredTime = dto.PreferredTime
        };
        db.PropertyVisits.Add(v);
        await db.SaveChangesAsync();
        db.AdminNotifications.Add(new AdminNotification { Title = "New property visit request", Message = $"{v.Name} requested a visit for {listing.Title} on {v.PreferredDate:dd MMM yyyy}.", Type = "PropertyVisit", RelatedEntityId = v.Id, ReferenceId = listing.ReferenceId, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await adminNotifier.SendAsync("New property visit request", $"{v.Name} requested a visit for {listing.Title} on {v.PreferredDate:dd MMM}.", listing.ReferenceId);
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
public class ModerateMarketplaceAccountDto
{
    [Required] public string VerificationStatus { get; set; } = "Pending";
    [Required] public string Status { get; set; } = "Active";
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
    public List<PropertyVideoDto> Videos { get; set; } = new();
    public string? Status { get; set; }
}
public class PropertyVideoDto
{
    [Required, MaxLength(1000)] public string Url { get; set; } = "";
    [Required, MaxLength(1000)] public string ThumbnailUrl { get; set; } = "";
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

public class SavedAddressDto
{
    [Required, MaxLength(1000)] public string FormattedAddress { get; set; } = "";
    [MaxLength(120)] public string HouseNumber { get; set; } = "";
    [MaxLength(200)] public string Road { get; set; } = "";
    [MaxLength(200)] public string Neighbourhood { get; set; } = "";
    [MaxLength(200)] public string Suburb { get; set; } = "";
    [Required, MaxLength(120)] public string City { get; set; } = "";
    [MaxLength(120)] public string District { get; set; } = "";
    [MaxLength(120)] public string State { get; set; } = "";
    [MaxLength(20)] public string Postcode { get; set; } = "";
    [MaxLength(100)] public string Country { get; set; } = "";
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
}
