using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class MarketplaceNotification
{
    public long Id { get; set; }
    [Required, MaxLength(128)] public string RecipientFirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string Title { get; set; } = string.Empty;
    [Required, MaxLength(500)] public string Message { get; set; } = string.Empty;
    [Required, MaxLength(40)] public string Type { get; set; } = "General";
    [MaxLength(40)] public string? RelatedEntityType { get; set; }
    [MaxLength(80)] public string? RelatedEntityId { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ReadAt { get; set; }
}