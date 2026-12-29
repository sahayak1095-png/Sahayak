using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class PropertyPayment
{
    public int Id { get; set; }
    public int PropertyListingId { get; set; }
    public int? PropertyVisitId { get; set; }
    [MaxLength(64)] public string? IdempotencyKey { get; set; }
    [Required, MaxLength(128)] public string CustomerFirebaseUid { get; set; } = "";
    [Required, MaxLength(120)] public string CustomerName { get; set; } = "";
    [Required, MaxLength(20)] public string Phone { get; set; } = "";
    [Required, MaxLength(20)] public string Purpose { get; set; } = "Unlock";
    public decimal Amount { get; set; }
    [Required, MaxLength(100)] public string UpiTransactionReference { get; set; } = "";
    [Required, MaxLength(1000)] public string PaymentScreenshotUrl { get; set; } = "";
    [Required, MaxLength(24)] public string Status { get; set; } = "Pending";
    [MaxLength(500)] public string? AdminNote { get; set; }
    [MaxLength(128)] public string? ReviewedByFirebaseUid { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public PropertyListing PropertyListing { get; set; } = null!;
    public PropertyVisit? PropertyVisit { get; set; }
}