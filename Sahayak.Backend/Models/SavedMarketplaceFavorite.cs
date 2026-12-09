using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class SavedMarketplaceFavorite
{
    public long Id { get; set; }
    [Required, MaxLength(128)] public string FirebaseUid { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string ItemType { get; set; } = string.Empty;
    [Required, MaxLength(100)] public string ItemId { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}