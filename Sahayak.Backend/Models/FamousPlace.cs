using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class FamousPlace
{
    public int Id { get; set; }
    [Required, MaxLength(160)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(160)] public string Area { get; set; } = string.Empty;
    [Required, MaxLength(80)] public string Category { get; set; } = "Nature";
    [MaxLength(1200)] public string Description { get; set; } = string.Empty;
    [MaxLength(3000)] public string FamousFor { get; set; } = string.Empty;
    public string DetailedDescription { get; set; } = string.Empty;
    public string KannadaDetailedDescription { get; set; } = string.Empty;
    public bool IsVeryFamous { get; set; }
    [MaxLength(1200)] public string KannadaDescription { get; set; } = string.Empty;
    [MaxLength(3000)] public string KannadaFamousFor { get; set; } = string.Empty;
    public string ImagesJson { get; set; } = "[]";
    [MaxLength(1000)] public string CoverImageUrl { get; set; } = string.Empty;
    [MaxLength(1000)] public string GoogleMapsUrl { get; set; } = string.Empty;
    [MaxLength(20)] public string Status { get; set; } = "Draft";
    public int SortOrder { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
