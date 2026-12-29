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
    [MaxLength(64)] public string? IdempotencyKey { get; set; }
    [Required, MaxLength(128)] public string OwnerFirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(160)] public string Title { get; set; } = string.Empty;
    [Required, MaxLength(40)] public string PropertyType { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string ListingType { get; set; } = "Sale";
    [MaxLength(20)] public string? RentPeriod { get; set; }
    [Required, MaxLength(20)] public string ListedByType { get; set; } = "Owner";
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
    public string VideosJson { get; set; } = "[]";
    public string AiVisualizationImagesJson { get; set; } = "[]";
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
    [MaxLength(20)] public string Status { get; set; } = "Requested";
    [MaxLength(30)] public string PaymentStatus { get; set; } = "Payment Pending";
    [MaxLength(300)] public string? MeetupLocation { get; set; }
    [MaxLength(1000)] public string? MeetupMapUrl { get; set; }
    [MaxLength(1000)] public string? PickupInstructions { get; set; }
    public DateTime? MeetupDate { get; set; }
    [MaxLength(40)] public string? MeetupTime { get; set; }
    [MaxLength(128)] public string? AssignedAgentFirebaseUid { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public PropertyListing? PropertyListing { get; set; }
}

 
public class LandBuyerRequirement
{
    public int Id { get; set; }
    [MaxLength(64)] public string? IdempotencyKey { get; set; }
    [Required, MaxLength(30)] public string ReferenceId { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    [MaxLength(20)] public string WhatsApp { get; set; } = string.Empty;
    [Required, MaxLength(180)] public string PreferredLocation { get; set; } = string.Empty;
    [Required, MaxLength(40)] public string LandType { get; set; } = string.Empty;
    [MaxLength(100)] public string LandArea { get; set; } = string.Empty;
    [MaxLength(20)] public string LandAreaUnit { get; set; } = "Acre";
    [MaxLength(100)] public string Budget { get; set; } = string.Empty;
    [MaxLength(60)] public string Purpose { get; set; } = string.Empty;
    [MaxLength(2000)] public string Notes { get; set; } = string.Empty;
    [MaxLength(30)] public string Status { get; set; } = "New";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class PropertyFavorite
{
    public int Id { get; set; }
    [Required, MaxLength(128)] public string FirebaseUid { get; set; } = string.Empty;
    public int PropertyListingId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public PropertyListing PropertyListing { get; set; } = null!;
}

public class PropertyMediaUpload
{
    public int Id { get; set; }
    [Required, MaxLength(128)] public string FirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(500)] public string ObjectKey { get; set; } = string.Empty;
    [Required, MaxLength(1000)] public string PublicUrl { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string MediaType { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ClaimedAt { get; set; }
}
