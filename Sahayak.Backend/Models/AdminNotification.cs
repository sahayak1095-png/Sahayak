using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class AdminNotification
{
    public int Id { get; set; }
    [Required, MaxLength(120)] public string Title { get; set; } = string.Empty;
    [Required, MaxLength(500)] public string Message { get; set; } = string.Empty;
    [Required, MaxLength(40)] public string Type { get; set; } = string.Empty;
    public int? RelatedEntityId { get; set; }
    [MaxLength(40)] public string? ReferenceId { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
