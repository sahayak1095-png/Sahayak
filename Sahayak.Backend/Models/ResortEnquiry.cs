using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class ResortEnquiry
{
    public int Id { get; set; }
    [Required, MaxLength(32)] public string ReferenceId { get; set; } = string.Empty;
    public int ResortListingId { get; set; }
    [Required, MaxLength(160)] public string ResortName { get; set; } = string.Empty;
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    public DateTime CheckIn { get; set; }
    public DateTime CheckOut { get; set; }
    [Range(1, 50)] public int Adults { get; set; } = 1;
    [Range(0, 50)] public int Children { get; set; }
    [Range(1, 30)] public int Rooms { get; set; } = 1;
    [Required, MaxLength(12)] public string RoomPreference { get; set; } = "Any";
    [MaxLength(120)] public string Budget { get; set; } = string.Empty;
    [MaxLength(1500)] public string Message { get; set; } = string.Empty;
    [MaxLength(24)] public string Status { get; set; } = "New";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
