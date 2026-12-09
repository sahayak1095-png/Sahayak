using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class ServicePayment
{
    public long Id { get; set; }
    public int ServiceRequestId { get; set; }
    [Required, MaxLength(20)] public string Status { get; set; } = "Unpaid";
    public decimal? Amount { get; set; }
    [MaxLength(30)] public string? Method { get; set; }
    [MaxLength(120)] public string? TransactionReference { get; set; }
    [MaxLength(500)] public string? AdminNote { get; set; }
    [MaxLength(128)] public string UpdatedByFirebaseUid { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}