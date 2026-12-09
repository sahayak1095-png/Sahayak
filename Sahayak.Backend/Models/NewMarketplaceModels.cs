using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class MarketplaceUser
{
    public int Id { get; set; }
    [Required, MaxLength(128)] public string FirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    [MaxLength(120)] public string DisplayName { get; set; } = string.Empty;
    [MaxLength(5)] public string PreferredLanguage { get; set; } = "en";
    public string? SavedAddressJson { get; set; }
    [MaxLength(20)] public string SellerVerificationStatus { get; set; } = "Pending";
    [MaxLength(20)] public string SellerStatus { get; set; } = "Active";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public List<MarketplaceUserRole> Roles { get; set; } = new();
}

public class MarketplaceUserRole
{
    public int Id { get; set; }
    public int UserId { get; set; }
    [Required, MaxLength(30)] public string Role { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public MarketplaceUser? User { get; set; }
}

public class ServiceProviderProfile
{
    public int Id { get; set; }
    [Required, MaxLength(128)] public string FirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string DisplayName { get; set; } = string.Empty;
    [MaxLength(100)] public string PrimaryCategory { get; set; } = string.Empty;
    public string ServiceAreasJson { get; set; } = "[]";
    [MaxLength(1000)] public string Bio { get; set; } = string.Empty;
    [MaxLength(20)] public string VerificationStatus { get; set; } = "Pending";
    [MaxLength(20)] public string Status { get; set; } = "Active";
    public bool IsAvailable { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class PropertyListing
{
    public int Id { get; set; }
    [Required, MaxLength(30)] public string ReferenceId { get; set; } = string.Empty;
    [Required, MaxLength(128)] public string OwnerFirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(160)] public string Title { get; set; } = string.Empty;
    [Required, MaxLength(40)] public string PropertyType { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string ListingType { get; set; } = "Sale";
    [MaxLength(3000)] public string Description { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public decimal? LandArea { get; set; }
    [MaxLength(20)] public string? LandAreaUnit { get; set; }
    [Required, MaxLength(100)] public string City { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string Locality { get; set; } = string.Empty;
    [MaxLength(300)] public string Address { get; set; } = string.Empty;
    [MaxLength(10)] public string PinCode { get; set; } = string.Empty;
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    [Required, MaxLength(20)] public string ContactPhone { get; set; } = string.Empty;
    public string ImagesJson { get; set; } = "[]";
    [MaxLength(20)] public string Status { get; set; } = "Pending";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class PropertyEnquiry
{
    public int Id { get; set; }
    public int PropertyListingId { get; set; }
    [Required, MaxLength(128)] public string EnquirerFirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    [MaxLength(1500)] public string Message { get; set; } = string.Empty;
    [MaxLength(20)] public string Status { get; set; } = "New";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public PropertyListing? PropertyListing { get; set; }
}

public class PropertyVisit
{
    public int Id { get; set; }
    public int PropertyListingId { get; set; }
    [Required, MaxLength(128)] public string VisitorFirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    public DateTime PreferredDate { get; set; }
    [MaxLength(40)] public string PreferredTime { get; set; } = string.Empty;
    public DateTime? AdminAdjustedDate { get; set; }
    [MaxLength(40)] public string? AdminAdjustedTime { get; set; }
    public DateTime? ConfirmedDate { get; set; }
    [MaxLength(40)] public string? ConfirmedTime { get; set; }
    [MaxLength(1000)] public string? MeetupLocationUrl { get; set; }
    [MaxLength(1000)] public string? MeetupInstructions { get; set; }
    [MaxLength(20)] public string PaymentStatus { get; set; } = "AwaitingPayment";
    [MaxLength(1000)] public string? AdminRemarks { get; set; }
    public decimal VisitFeeAmount { get; set; } = 149m;
    [MaxLength(20)] public string Status { get; set; } = "Requested";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public PropertyListing? PropertyListing { get; set; }
}
