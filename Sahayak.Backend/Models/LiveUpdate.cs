using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class LiveUpdate
{
    public int Id { get; set; }
    [Required, MaxLength(140)] public string Title { get; set; } = string.Empty;
    [Required, MaxLength(1200)] public string Description { get; set; } = string.Empty;
    [MaxLength(1000)] public string? ImageUrl { get; set; }
    [MaxLength(1000)] public string? LinkUrl { get; set; }
    [Required, MaxLength(40)] public string Category { get; set; } = "Announcement";
    public bool IsPublished { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
