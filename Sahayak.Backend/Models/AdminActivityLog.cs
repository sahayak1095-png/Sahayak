using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class AdminActivityLog
{
    public long Id { get; set; }
    [Required, MaxLength(128)] public string ActorFirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(80)] public string Action { get; set; } = string.Empty;
    [Required, MaxLength(40)] public string EntityType { get; set; } = string.Empty;
    [MaxLength(80)] public string EntityId { get; set; } = string.Empty;
    [Required, MaxLength(500)] public string Summary { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
