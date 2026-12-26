using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class ServiceCategory
{
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Icon { get; set; } = string.Empty;

    public List<ServiceItem> Items { get; set; } = new();
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ServiceItem
{
    public int Id { get; set; }

    [Required]
    [MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    public int CategoryId { get; set; }
    public ServiceCategory? Category { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class AreaCoordinate
{
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string AreaName { get; set; } = string.Empty;

    [Required]
    [MaxLength(10)]
    public string PinCode { get; set; } = string.Empty;

    [Required]
    public double Latitude { get; set; }

    [Required]
    public double Longitude { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ServiceRequest
{
    public int Id { get; set; }

    [MaxLength(128)]
    public string? FirebaseUid { get; set; }

    [MaxLength(128)]
    public string? AssignedProviderFirebaseUid { get; set; }

    [Required]
    [MaxLength(20)]
    public string ReferenceId { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(20)]
    public string Phone { get; set; } = string.Empty;

    // Address
    [MaxLength(50)]
    public string Floor { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Building { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Street { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Area { get; set; } = string.Empty;

    [MaxLength(50)]
    public string City { get; set; } = "Bengaluru";

    [MaxLength(10)]
    public string PinCode { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Landmark { get; set; } = string.Empty;

    // Location
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }

    // Service Info
    [MaxLength(100)]
    public string Category { get; set; } = string.Empty;

    public string? SelectedServices { get; set; } // JSON array

    // Schedule
    [MaxLength(50)]
    public string? PreferredDate { get; set; }

    [MaxLength(50)]
    public string? PreferredTime { get; set; }

    // Additional Info
    public string? Notes { get; set; }

    [MaxLength(20)]
    public string Status { get; set; } = "New";

    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class AdminUser
{
    public int Id { get; set; }

    [Required]
    [MaxLength(50)]
    public string Username { get; set; } = string.Empty;

    [Required]
    public string PasswordHash { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ServiceLog
{
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string PersonName { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string TaskDescription { get; set; } = string.Empty;

    [MaxLength(100)]
    public string ServiceType { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class MatrimonyProfile
{
    public int Id { get; set; }
    [Required, MaxLength(128)] public string FirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string DisplayName { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Gender { get; set; } = string.Empty;
    public DateTime DateOfBirth { get; set; }
    public int? HeightCm { get; set; }
    [MaxLength(160)] public string Education { get; set; } = string.Empty;
    [MaxLength(160)] public string Profession { get; set; } = string.Empty;
    [MaxLength(100)] public string City { get; set; } = string.Empty;
    [MaxLength(100)] public string State { get; set; } = "Karnataka";
    [MaxLength(160)] public string NativePlace { get; set; } = string.Empty;
    [MaxLength(800)] public string LanguagesJson { get; set; } = "[]";
    [MaxLength(1600)] public string About { get; set; } = string.Empty;
    [MaxLength(1000)] public string PhotoUrl { get; set; } = string.Empty;
    public int PreferredAgeMin { get; set; } = 21;
    public int PreferredAgeMax { get; set; } = 35;
    [MaxLength(100)] public string PreferredCity { get; set; } = string.Empty;
    [MaxLength(160)] public string PreferredEducation { get; set; } = string.Empty;
    public bool ConsentAccepted { get; set; }
    [MaxLength(20)] public string VerificationStatus { get; set; } = "Pending";
    [MaxLength(20)] public string Status { get; set; } = "Active";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class MatrimonyInterest
{
    public int Id { get; set; }
    [Required, MaxLength(128)] public string SenderFirebaseUid { get; set; } = string.Empty;
    public int ReceiverProfileId { get; set; }
    [MaxLength(20)] public string Status { get; set; } = "Pending";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class MatrimonySubscription
{
    public int Id { get; set; }
    [Required, MaxLength(128)] public string FirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Plan { get; set; } = "Basic";
    public decimal Amount { get; set; }
    public int DurationMonths { get; set; }
    [Required, MaxLength(100)] public string UpiTransactionReference { get; set; } = string.Empty;
    [Required, MaxLength(1000)] public string PaymentScreenshotUrl { get; set; } = string.Empty;
    [MaxLength(20)] public string Status { get; set; } = "Pending";
    [MaxLength(500)] public string AdminNote { get; set; } = string.Empty;
    [MaxLength(128)] public string ReviewedByFirebaseUid { get; set; } = string.Empty;
    public DateTime? ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
