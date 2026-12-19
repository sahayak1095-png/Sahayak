using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class ResortBooking
{
    public int Id { get; set; }
    [Required, MaxLength(32)] public string ReferenceId { get; set; } = "";
    [Required, MaxLength(128)] public string FirebaseUid { get; set; } = "";
    public int ResortListingId { get; set; }
    public int AccommodationUnitId { get; set; }
    [Required, MaxLength(160)] public string ResortName { get; set; } = "";
    [Required, MaxLength(120)] public string UnitName { get; set; } = "";
    [Required, MaxLength(100)] public string CustomerName { get; set; } = "";
    [Required, MaxLength(20)] public string Phone { get; set; } = "";
    public DateTime CheckIn { get; set; }
    public DateTime CheckOut { get; set; }
    public int Nights { get; set; }
    public int Quantity { get; set; }
    public int Adults { get; set; }
    public int Children { get; set; }
    public decimal UnitPricePerNight { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AdvancePercentageSnapshot { get; set; }
    public decimal AdvanceAmount { get; set; }
    public decimal BalanceAmount { get; set; }
    [MaxLength(100)] public string? UpiTransactionReference { get; set; }
    [MaxLength(1000)] public string? PaymentScreenshotUrl { get; set; }
    [MaxLength(32)] public string BookingStatus { get; set; } = "Awaiting Payment";
    [MaxLength(32)] public string PaymentStatus { get; set; } = "Not Submitted";
    [MaxLength(500)] public string? AdminNote { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class ResortPaymentSettings
{
    public int Id { get; set; } = 1;
    [MaxLength(120)] public string PayeeName { get; set; } = "Saha-yak";
    [MaxLength(120)] public string UpiId { get; set; } = "";
    [MaxLength(1000)] public string QrImageUrl { get; set; } = "";
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
