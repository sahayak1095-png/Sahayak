using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class VisitorCheckIn
{
    public int Id { get; set; }
    [Required, MaxLength(80)] public string Name { get; set; } = string.Empty;
    [MaxLength(20)] public string LocationPermissionStatus { get; set; } = "Skipped";
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public double? AccuracyMeters { get; set; }
    [MaxLength(500)] public string? UserAgent { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
