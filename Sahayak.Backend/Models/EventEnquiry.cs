using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class EventEnquiry
{
    public int Id { get; set; }
    [Required, MaxLength(28)] public string ReferenceId { get; set; } = string.Empty;
    [MaxLength(128)] public string? FirebaseUid { get; set; }
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    [Required, MaxLength(80)] public string EventCategory { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string EventType { get; set; } = string.Empty;
    public DateTime EventDate { get; set; }
    [MaxLength(40)] public string EventTime { get; set; } = "Flexible";
    [Required, MaxLength(180)] public string Location { get; set; } = string.Empty;
    public int? GuestCount { get; set; }
    public decimal? Budget { get; set; }
    [MaxLength(2000)] public string Details { get; set; } = string.Empty;
    [MaxLength(32)] public string Status { get; set; } = "New";
    public decimal? ConfirmedAmount { get; set; }
    public decimal? AdvanceAmount { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
