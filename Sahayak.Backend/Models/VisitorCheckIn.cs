using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class VisitorCheckIn
{
    public int Id { get; set; }
    [MaxLength(80)] public string Name { get; set; } = string.Empty;
    [MaxLength(160)] public string Location { get; set; } = string.Empty;
    [MaxLength(20)] public string LocationPermissionStatus { get; set; } = "Manual";
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public double? AccuracyMeters { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
