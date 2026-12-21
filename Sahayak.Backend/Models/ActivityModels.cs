using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class ActivityListing
{
    public int Id { get; set; }
    [Required, MaxLength(30)] public string ReferenceId { get; set; } = "";
    [Required, MaxLength(120)] public string HostName { get; set; } = "Dolphin Adventure";
    [Required, MaxLength(160)] public string Name { get; set; } = "";
    [MaxLength(200)] public string Category { get; set; } = "Water Activities";
    [MaxLength(2500)] public string Description { get; set; } = "";
    [MaxLength(300)] public string PickupLocation { get; set; } = "";
    public string TimingsJson { get; set; } = "[]";
    public string SlotsJson { get; set; } = "[]";
    public string ImagesJson { get; set; } = "[]";
    [MaxLength(1000)] public string VideoUrl { get; set; } = "";
    public decimal PricePerPerson { get; set; }
    public decimal Rating { get; set; }
    public int ReviewCount { get; set; }
    public bool IsPublished { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class ActivityBooking
{
    public int Id { get; set; }
    [Required, MaxLength(30)] public string ReferenceId { get; set; } = "";
    public int ActivityListingId { get; set; }
    [Required, MaxLength(128)] public string FirebaseUid { get; set; } = "";
    [Required, MaxLength(120)] public string CustomerName { get; set; } = "";
    [Required, MaxLength(20)] public string Phone { get; set; } = "";
    public DateTime ActivityDate { get; set; }
    [Required, MaxLength(80)] public string Slot { get; set; } = "";
    [Range(1, 100)] public int Participants { get; set; }
    public decimal TotalAmount { get; set; }
    [MaxLength(30)] public string Status { get; set; } = "Pending";
    [MaxLength(1000)] public string AdminNote { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public ActivityListing? Activity { get; set; }
}