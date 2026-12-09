using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class ProviderReview
{
    public long Id { get; set; }
    public int ServiceRequestId { get; set; }
    [Required, MaxLength(128)] public string ProviderFirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(128)] public string CustomerFirebaseUid { get; set; } = string.Empty;
    [Range(1, 5)] public int Rating { get; set; }
    [MaxLength(1000)] public string Comment { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}