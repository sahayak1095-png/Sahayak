using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/resorts")]
public class ResortsController(SahayakContext db) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    private bool IsAdmin => User.HasClaim("admin", "true");

    [HttpGet]
    public async Task<IActionResult> Browse([FromQuery] string? city, [FromQuery] string? type, [FromQuery] string? search)
    {
        var query = db.ResortListings.AsNoTracking().Where(x => x.Status == "Published");
        if (!string.IsNullOrWhiteSpace(city)) query = query.Where(x => x.City.ToLower().Contains(city.Trim().ToLower()) || x.Locality.ToLower().Contains(city.Trim().ToLower()));
        if (!string.IsNullOrWhiteSpace(type)) query = query.Where(x => x.AccommodationType == type);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x => x.Name.ToLower().Contains(term) || x.City.ToLower().Contains(term) || x.Locality.ToLower().Contains(term));
        }
        var rows = await query.Include(x => x.Units).OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync();
        return Ok(rows.Select(ToCustomerView));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Details(int id)
    {
        var resort = await db.ResortListings.AsNoTracking().Include(x => x.Units)
            .SingleOrDefaultAsync(x => x.Id == id && x.Status == "Published");
        return resort == null ? NotFound() : Ok(ToCustomerView(resort));
    }

    [Authorize]
    [HttpGet("mine")]
    public async Task<IActionResult> Mine()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var rows = await db.ResortListings.AsNoTracking().Where(x => x.OwnerFirebaseUid == uid)
            .OrderByDescending(x => x.UpdatedAt)
            .Select(x => new { x.Id, x.ReferenceId, x.Name, x.AccommodationType, x.City, x.Locality, x.Status, x.CreatedAt, x.UpdatedAt,
                UnitCount = x.Units.Count })
            .ToListAsync();
        return Ok(rows);
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateResortListingDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        // Any signed-in owner may submit a listing; publication is controlled by admin verification.
        if (!ValidAccommodationType(dto.AccommodationType)) return BadRequest("Choose Resort, Homestay, Beach Stay, Cottage, Tent or Villa.");
        if (dto.ImageUrls.Count > 20 || dto.Amenities.Count > 40) return BadRequest("A listing can include up to 20 photos and 40 amenities.");
        var listing = new ResortListing
        {
            ReferenceId = "ST-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            OwnerFirebaseUid = uid, Name = dto.Name.Trim(), AccommodationType = dto.AccommodationType,
            Description = dto.Description?.Trim() ?? "", City = dto.City.Trim(), Locality = dto.Locality.Trim(),
            Address = dto.Address?.Trim() ?? "", Latitude = dto.Latitude, Longitude = dto.Longitude,
            ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls),
            AmenitiesJson = System.Text.Json.JsonSerializer.Serialize(dto.Amenities),
            AdvancePercentage = dto.AdvancePercentage, Status = "Pending", CustomerVisibleFieldsJson = "[]"
        };
        db.ResortListings.Add(listing);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Details), new { id = listing.Id }, new { listing.Id, listing.ReferenceId, listing.Status });
    }

    [Authorize]
    [HttpPost("{id:int}/units")]
    public async Task<IActionResult> AddUnit(int id, [FromBody] CreateResortUnitDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var listing = await db.ResortListings.SingleOrDefaultAsync(x => x.Id == id && x.OwnerFirebaseUid == uid);
        if (listing == null) return NotFound();
        if (listing.Status == "Rejected") return BadRequest("Update the resort listing with the administrator before adding accommodation units.");
        if (dto.ImageUrls.Count > 12) return BadRequest("A room or unit can include up to 12 photos.");
        var unit = new ResortAccommodationUnit
        {
            ResortListingId = id, Name = dto.Name.Trim(), UnitType = dto.UnitType.Trim(),
            Description = dto.Description?.Trim() ?? "", MaxGuests = dto.MaxGuests,
            TotalUnits = dto.TotalUnits, BasePricePerNight = dto.BasePricePerNight,
            ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls)
        };
        db.ResortAccommodationUnits.Add(unit);
        await db.SaveChangesAsync();
        return Ok(new { unit.Id, unit.ResortListingId, unit.Name, unit.Status });
    }

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> AdminList([FromQuery] string? status)
    {
        if (!IsAdmin) return Forbid();
        var query = db.ResortListings.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status) && status != "All") query = query.Where(x => x.Status == status);
        var rows = await query.OrderByDescending(x => x.CreatedAt).Take(200)
            .Select(x => new { x.Id, x.ReferenceId, x.Name, x.AccommodationType, x.Description, x.City, x.Locality, x.Address, x.Latitude, x.Longitude, x.ImagesJson, x.VideosJson, x.AmenitiesJson, x.GooglePlaceId, x.GoogleRating, x.GoogleReviewCount, x.AdvancePercentage, x.CustomerVisibleFieldsJson, x.Status, x.CreatedAt, x.UpdatedAt, Units = x.Units.Select(u => new { u.Id, u.Name, u.UnitType, u.Description, u.MaxGuests, u.TotalUnits, u.BasePricePerNight, u.ImagesJson, u.Status }).ToList() })
            .ToListAsync();
        return Ok(rows);
    }

    [Authorize]
    [HttpPut("admin/{id:int}/moderation")]
    public async Task<IActionResult> Moderate(int id, [FromBody] ModerateResortDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (dto.Status != "Published" && dto.Status != "Rejected" && dto.Status != "NeedsChanges")
            return BadRequest("Unsupported resort moderation status.");
        var listing = await db.ResortListings.FindAsync(id);
        if (listing == null) return NotFound();
        if (dto.Status == "Published")
        {
            var visibleFields = System.Text.Json.JsonSerializer.Deserialize<List<string>>(listing.CustomerVisibleFieldsJson ?? "[]") ?? new List<string>();
            if (visibleFields.Count == 0) return BadRequest("Choose customer-visible details in Edit resort before publishing this listing.");
        }
        listing.Status = dto.Status;
        listing.UpdatedAt = DateTime.UtcNow;
        db.AdminActivityLogs.Add(new AdminActivityLog
        {
            ActorFirebaseUid = FirebaseUid ?? "admin",
            Action = "Moderated resort listing",
            EntityType = "ResortListing",
            EntityId = listing.Id.ToString(),
            Summary = $"Resort {listing.ReferenceId} changed to {dto.Status}",
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
        return Ok(new { listing.Id, listing.ReferenceId, listing.Status, listing.UpdatedAt });
    }

    [Authorize]
    [HttpPost("admin")]
    public async Task<IActionResult> AdminCreate([FromBody] AdminResortDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!ValidAccommodationType(dto.AccommodationType)) return BadRequest("Choose Resort, Homestay, Cottage or Villa.");
        if (dto.ImageUrls.Count > 30 || dto.VideoUrls.Count > 10 || dto.Amenities.Count > 60) return BadRequest("Media or amenity limit exceeded.");
        var listing = new ResortListing {
            ReferenceId = "ST-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            OwnerFirebaseUid = "admin", Name = dto.Name.Trim(), AccommodationType = dto.AccommodationType,
            Description = dto.Description?.Trim() ?? "", City = dto.City.Trim(), Locality = dto.Locality.Trim(),
            Address = dto.Address?.Trim() ?? "", Latitude = dto.Latitude, Longitude = dto.Longitude,
            ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls),
            VideosJson = System.Text.Json.JsonSerializer.Serialize(dto.VideoUrls),
            AmenitiesJson = System.Text.Json.JsonSerializer.Serialize(dto.Amenities),
            GooglePlaceId = dto.GooglePlaceId?.Trim() ?? "", GoogleRating = dto.GoogleRating,
            GoogleReviewCount = dto.GoogleReviewCount, AdvancePercentage = dto.AdvancePercentage, CustomerVisibleFieldsJson = System.Text.Json.JsonSerializer.Serialize(dto.CustomerVisibleFields), Status = dto.Publish ? "Published" : "Draft"
        };
        db.ResortListings.Add(listing);
        await db.SaveChangesAsync();
        return Ok(new { listing.Id, listing.ReferenceId, listing.Status });
    }

    [Authorize]
    [HttpPut("admin/{id:int}")]
    public async Task<IActionResult> AdminUpdate(int id, [FromBody] AdminResortDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!ValidAccommodationType(dto.AccommodationType)) return BadRequest("Choose Resort, Homestay, Cottage or Villa.");
        if (dto.ImageUrls.Count > 30 || dto.VideoUrls.Count > 10 || dto.Amenities.Count > 60) return BadRequest("Media or amenity limit exceeded.");
        var listing = await db.ResortListings.FindAsync(id);
        if (listing == null) return NotFound();
        listing.Name = dto.Name.Trim(); listing.AccommodationType = dto.AccommodationType;
        listing.Description = dto.Description?.Trim() ?? ""; listing.City = dto.City.Trim();
        listing.Locality = dto.Locality.Trim(); listing.Address = dto.Address?.Trim() ?? "";
        listing.Latitude = dto.Latitude; listing.Longitude = dto.Longitude;
        listing.ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls);
        listing.VideosJson = System.Text.Json.JsonSerializer.Serialize(dto.VideoUrls);
        listing.AmenitiesJson = System.Text.Json.JsonSerializer.Serialize(dto.Amenities);
        listing.GooglePlaceId = dto.GooglePlaceId?.Trim() ?? ""; listing.GoogleRating = dto.GoogleRating;
        listing.GoogleReviewCount = dto.GoogleReviewCount; listing.AdvancePercentage = dto.AdvancePercentage; listing.CustomerVisibleFieldsJson = System.Text.Json.JsonSerializer.Serialize(dto.CustomerVisibleFields); listing.Status = dto.Publish ? "Published" : "Draft";
        listing.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { listing.Id, listing.ReferenceId, listing.Status, listing.UpdatedAt });
    }

    [Authorize]
    [HttpPost("admin/{id:int}/units")]
    public async Task<IActionResult> AdminAddUnit(int id, [FromBody] CreateResortUnitDto dto)
    {
        if (!IsAdmin) return Forbid();
        var listing = await db.ResortListings.FindAsync(id);
        if (listing == null) return NotFound();
        if (dto.ImageUrls.Count > 12) return BadRequest("A room or unit can include up to 12 photos.");
        var unit = new ResortAccommodationUnit {
            ResortListingId = id, Name = dto.Name.Trim(), UnitType = dto.UnitType.Trim(),
            Description = dto.Description?.Trim() ?? "", MaxGuests = dto.MaxGuests,
            TotalUnits = dto.TotalUnits, BasePricePerNight = dto.BasePricePerNight,
            ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls), Status = "Active"
        };
        db.ResortAccommodationUnits.Add(unit);
        await db.SaveChangesAsync();
        return Ok(new { unit.Id, unit.ResortListingId, unit.Name, unit.UnitType, unit.BasePricePerNight, unit.Status });
    }

    [Authorize]
    [HttpPut("admin/{id:int}/units/{unitId:int}")]
    public async Task<IActionResult> AdminUpdateUnit(int id, int unitId, [FromBody] CreateResortUnitDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (dto.ImageUrls.Count > 12) return BadRequest("A room or unit can include up to 12 photos.");
        var unit = await db.ResortAccommodationUnits.SingleOrDefaultAsync(x => x.Id == unitId && x.ResortListingId == id);
        if (unit == null) return NotFound();
        unit.Name = dto.Name.Trim(); unit.UnitType = dto.UnitType.Trim();
        unit.Description = dto.Description?.Trim() ?? ""; unit.MaxGuests = dto.MaxGuests;
        unit.TotalUnits = dto.TotalUnits; unit.BasePricePerNight = dto.BasePricePerNight;
        unit.ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls);
        unit.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { unit.Id, unit.ResortListingId, unit.Name, unit.UnitType, unit.BasePricePerNight, unit.Status });
    }

    [Authorize]
    [HttpDelete("admin/{id:int}/units/{unitId:int}")]
    public async Task<IActionResult> AdminDeleteUnit(int id, int unitId)
    {
        if (!IsAdmin) return Forbid();
        var unit = await db.ResortAccommodationUnits.SingleOrDefaultAsync(x => x.Id == unitId && x.ResortListingId == id);
        if (unit == null) return NotFound();
        db.ResortAccommodationUnits.Remove(unit);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [Authorize]
    [HttpDelete("admin/{id:int}")]
    public async Task<IActionResult> AdminDelete(int id)
    {
        if (!IsAdmin) return Forbid();
        var listing = await db.ResortListings.Include(x => x.Units).SingleOrDefaultAsync(x => x.Id == id);
        if (listing == null) return NotFound();
        db.ResortListings.Remove(listing);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static PublicResortListingDto ToCustomerView(ResortListing listing)
    {
        var fields = System.Text.Json.JsonSerializer.Deserialize<HashSet<string>>(listing.CustomerVisibleFieldsJson ?? "[]") ?? new HashSet<string>();
        bool show(string field) => fields.Contains(field);
        return new PublicResortListingDto
        {
            Id = listing.Id, ReferenceId = listing.ReferenceId, Name = listing.Name, AccommodationType = listing.AccommodationType,
            Description = show("description") ? listing.Description : "",
            City = show("location") ? listing.City : "", Locality = show("location") ? listing.Locality : "",
            Address = show("location") ? listing.Address : "", Latitude = show("location") ? listing.Latitude : null,
            Longitude = show("location") ? listing.Longitude : null,
            ImagesJson = show("photos") ? listing.ImagesJson : "[]",
            VideosJson = show("videos") ? listing.VideosJson : "[]",
            GooglePlaceId = show("location") ? listing.GooglePlaceId : "",
            GoogleRating = show("googleRating") ? listing.GoogleRating : null,
            GoogleReviewCount = show("googleRating") ? listing.GoogleReviewCount : null,
            AmenitiesJson = show("amenities") ? listing.AmenitiesJson : "[]",
            AdvancePercentage = show("advancePolicy") ? listing.AdvancePercentage : 0m,
            CustomerVisibleFieldsJson = listing.CustomerVisibleFieldsJson,
            Units = show("roomTypes") ? listing.Units.Where(u => u.Status == "Active").Select(u => new PublicResortUnitDto
            {
                Id = u.Id, Name = u.Name, UnitType = u.UnitType, Description = u.Description,
                MaxGuests = u.MaxGuests, TotalUnits = u.TotalUnits,
                BasePricePerNight = show("pricing") ? u.BasePricePerNight : 0m,
                ImagesJson = show("photos") ? u.ImagesJson : "[]"
            }).ToList() : new List<PublicResortUnitDto>()
        };
    }

    private sealed class PublicResortListingDto
    {
        public int Id { get; set; } public string ReferenceId { get; set; } = "";
        public string Name { get; set; } = ""; public string AccommodationType { get; set; } = "";
        public string Description { get; set; } = ""; public string City { get; set; } = "";
        public string Locality { get; set; } = ""; public string Address { get; set; } = "";
        public double? Latitude { get; set; } public double? Longitude { get; set; }
        public string ImagesJson { get; set; } = "[]"; public string VideosJson { get; set; } = "[]";
        public string GooglePlaceId { get; set; } = ""; public decimal? GoogleRating { get; set; }
        public int? GoogleReviewCount { get; set; } public string AmenitiesJson { get; set; } = "[]";
        public decimal AdvancePercentage { get; set; } public string CustomerVisibleFieldsJson { get; set; } = "[]";
        public List<PublicResortUnitDto> Units { get; set; } = new();
    }
    private sealed class PublicResortUnitDto
    {
        public int Id { get; set; } public string Name { get; set; } = ""; public string UnitType { get; set; } = "";
        public string Description { get; set; } = ""; public int MaxGuests { get; set; }
        public int TotalUnits { get; set; } public decimal BasePricePerNight { get; set; } public string ImagesJson { get; set; } = "[]";
    }

    private static bool ValidAccommodationType(string value) =>
        new[] { "Resort", "Homestay", "Beach Stay", "Cottage", "Tent", "Villa" }.Contains(value, StringComparer.OrdinalIgnoreCase);
}

public class CreateResortListingDto
{
    [Required, MaxLength(160)] public string Name { get; set; } = "";
    [Required, MaxLength(24)] public string AccommodationType { get; set; } = "Resort";
    [MaxLength(3000)] public string? Description { get; set; }
    [Required, MaxLength(160)] public string City { get; set; } = "";
    [Required, MaxLength(160)] public string Locality { get; set; } = "";
    [Required, MinLength(8), MaxLength(500)] public string Address { get; set; } = "";
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public List<string> ImageUrls { get; set; } = new();
    public List<string> Amenities { get; set; } = new();
    [Range(typeof(decimal), "0", "100")] public decimal AdvancePercentage { get; set; } = 0m;
}

public class CreateResortUnitDto
{
    [Required, MaxLength(120)] public string Name { get; set; } = "";
    [Required, MaxLength(24)] public string UnitType { get; set; } = "Room";
    [MaxLength(1200)] public string? Description { get; set; }
    [Range(1, 30)] public int MaxGuests { get; set; } = 2;
    [Range(1, 500)] public int TotalUnits { get; set; } = 1;
    [Range(typeof(decimal), "0.01", "9999999")] public decimal BasePricePerNight { get; set; }
    public List<string> ImageUrls { get; set; } = new();
}

public class ModerateResortDto { [Required] public string Status { get; set; } = ""; }

public class AdminResortDto
{
    [Required, MaxLength(160)] public string Name { get; set; } = "";
    [Required, MaxLength(24)] public string AccommodationType { get; set; } = "Resort";
    [MaxLength(3000)] public string? Description { get; set; }
    [Required, MaxLength(160)] public string City { get; set; } = "";
    [Required, MaxLength(160)] public string Locality { get; set; } = "";
    [MaxLength(500)] public string? Address { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    [MaxLength(160)] public string? GooglePlaceId { get; set; }
    [Range(typeof(decimal), "0", "5")] public decimal? GoogleRating { get; set; }
    [Range(0, 10000000)] public int? GoogleReviewCount { get; set; }
    [Range(typeof(decimal), "0", "100")] public decimal AdvancePercentage { get; set; } = 0m;
    public List<string> ImageUrls { get; set; } = new();
    public List<string> VideoUrls { get; set; } = new();
    public List<string> Amenities { get; set; } = new();
    public List<string> CustomerVisibleFields { get; set; } = new() { "name", "description", "location", "photos", "amenities", "roomTypes", "pricing", "advancePolicy" };
    public bool Publish { get; set; }
}
