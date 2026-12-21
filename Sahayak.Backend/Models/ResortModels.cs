using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class ResortListing
{
    public int Id { get; set; }
    [Required, MaxLength(24)] public string ReferenceId { get; set; } = string.Empty;
    [Required, MaxLength(128)] public string OwnerFirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(160)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(24)] public string AccommodationType { get; set; } = "Resort";
    [MaxLength(3000)] public string Description { get; set; } = string.Empty;
    [Required, MaxLength(160)] public string City { get; set; } = string.Empty;
    [Required, MaxLength(160)] public string Locality { get; set; } = string.Empty;
    [MaxLength(500)] public string Address { get; set; } = string.Empty;
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public string ImagesJson { get; set; } = "[]";
    public string VideosJson { get; set; } = "[]";
    [MaxLength(160)] public string GooglePlaceId { get; set; } = string.Empty;
    public decimal? GoogleRating { get; set; }
    public int? GoogleReviewCount { get; set; }
    public string AmenitiesJson { get; set; } = "[]";
    [Range(typeof(decimal), "0", "100")] public decimal AdvancePercentage { get; set; } = 0m;
    public string CustomerVisibleFieldsJson { get; set; } = "[\"name\",\"description\",\"location\",\"photos\",\"videos\",\"amenities\",\"roomTypes\",\"pricing\",\"advancePolicy\",\"googleRating\"]";
    [MaxLength(20)] public string Status { get; set; } = "Pending";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public List<ResortAccommodationUnit> Units { get; set; } = new();
}

public class ResortAccommodationUnit
{
    public int Id { get; set; }
    public int ResortListingId { get; set; }
    public ResortListing? ResortListing { get; set; }
    [Required, MaxLength(120)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(24)] public string UnitType { get; set; } = "Room";
    [MaxLength(1200)] public string Description { get; set; } = string.Empty;
    public int MaxGuests { get; set; } = 2;
    public int TotalUnits { get; set; } = 1;
    public decimal BasePricePerNight { get; set; }
    public string ImagesJson { get; set; } = "[]";
    [MaxLength(20)] public string Status { get; set; } = "Active";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
