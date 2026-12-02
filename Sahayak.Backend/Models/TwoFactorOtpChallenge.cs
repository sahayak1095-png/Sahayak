using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class TwoFactorOtpChallenge
{
    public Guid Id { get; set; } = Guid.NewGuid();
    [Required, MaxLength(20)] public string PhoneNumber { get; set; } = string.Empty;
    [Required, MaxLength(100)] public string ProviderSessionId { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public int AttemptCount { get; set; }
    public bool IsConsumed { get; set; }
}
