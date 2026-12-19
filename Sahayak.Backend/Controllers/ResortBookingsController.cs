using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;
using Sahayak.Backend.Services;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/resort-bookings")]
public class ResortBookingsController(SahayakContext db, IAdminNotifier adminNotifier) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    private bool IsAdmin => User.HasClaim("admin", "true");

    [HttpGet("payment-settings")]
    public async Task<IActionResult> PaymentSettings()
    {
        var settings = await db.ResortPaymentSettings.AsNoTracking().SingleOrDefaultAsync(x => x.Id == 1);
        if (settings == null) return Ok(new { payeeName = "Saha-yak", upiId = "", qrImageUrl = "" });
        return Ok(new { payeeName = settings.PayeeName, upiId = settings.UpiId, qrImageUrl = settings.QrImageUrl });
    }

    [Authorize]
    [HttpPut("payment-settings")]
    public async Task<IActionResult> UpdatePaymentSettings([FromBody] UpdateResortPaymentSettingsDto dto)
    {
        if (!IsAdmin) return Forbid();
        var settings = await db.ResortPaymentSettings.SingleOrDefaultAsync(x => x.Id == 1);
        if (settings == null) { settings = new ResortPaymentSettings { Id = 1 }; db.ResortPaymentSettings.Add(settings); }
        settings.PayeeName = dto.PayeeName.Trim();
        settings.UpiId = dto.UpiId.Trim();
        settings.QrImageUrl = dto.QrImageUrl.Trim();
        settings.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { settings.PayeeName, settings.UpiId, settings.QrImageUrl, settings.UpdatedAt });
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateResortBookingDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var verifiedPhone = User.FindFirst("phone_number")?.Value;
        var verifiedDigits = new string((verifiedPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        var suppliedDigits = new string((dto.Phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (verifiedDigits.Length < 10 || suppliedDigits.Length < 10 || !verifiedDigits.EndsWith(suppliedDigits[^10..], StringComparison.Ordinal))
            return BadRequest("The booking phone number must match the Firebase-verified mobile number.");
        if (dto.CheckIn.Date < DateTime.UtcNow.Date || dto.CheckOut.Date <= dto.CheckIn.Date) return BadRequest("Choose valid check-in and check-out dates.");
        var resort = await db.ResortListings.AsNoTracking().SingleOrDefaultAsync(x => x.Id == dto.ResortListingId && x.Status == "Published");
        if (resort == null) return NotFound("This stay is no longer published.");
        if (resort.AdvancePercentage <= 0 || resort.AdvancePercentage > 100) return Conflict("Online booking is not configured for this stay yet. Please submit an enquiry.");
        var paymentSettings = await db.ResortPaymentSettings.AsNoTracking().SingleOrDefaultAsync(x => x.Id == 1);
        if (string.IsNullOrWhiteSpace(paymentSettings?.QrImageUrl)) return Conflict("Saha-yak online payment setup is not ready yet. Please submit an enquiry.");
        var unit = await db.ResortAccommodationUnits.AsNoTracking().SingleOrDefaultAsync(x => x.Id == dto.AccommodationUnitId && x.ResortListingId == resort.Id && x.Status == "Active");
        if (unit == null) return NotFound("Choose an active room or accommodation option.");
        if (dto.Quantity < 1 || dto.Quantity > unit.TotalUnits || dto.Adults < 1 || dto.Adults + dto.Children > unit.MaxGuests * dto.Quantity)
            return BadRequest("Check the number of rooms and guests for this accommodation.");
        var nights = (dto.CheckOut.Date - dto.CheckIn.Date).Days;
        if (nights > 60) return BadRequest("Bookings can be made for up to 60 nights online.");
        var start = DateTime.SpecifyKind(dto.CheckIn.Date, DateTimeKind.Utc);
        var end = DateTime.SpecifyKind(dto.CheckOut.Date, DateTimeKind.Utc);
        var occupied = await db.ResortBookings.Where(x => x.AccommodationUnitId == unit.Id &&
            (x.PaymentStatus == "Payment Verification Pending" || x.PaymentStatus == "Payment Confirmed") &&
            x.CheckIn < end && x.CheckOut > start).SumAsync(x => (int?)x.Quantity) ?? 0;
        if (occupied + dto.Quantity > unit.TotalUnits) return Conflict("The selected quantity is not currently available for these dates. Please enquire with our team.");
        var total = decimal.Round(unit.BasePricePerNight * nights * dto.Quantity, 2);
        var advance = decimal.Round(total * resort.AdvancePercentage / 100m, 2);
        var row = new ResortBooking {
            ReferenceId = "STB-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            FirebaseUid = uid, ResortListingId = resort.Id, AccommodationUnitId = unit.Id,
            ResortName = resort.Name, UnitName = unit.Name, CustomerName = dto.CustomerName.Trim(), Phone = verifiedPhone!,
            CheckIn = start, CheckOut = end, Nights = nights, Quantity = dto.Quantity, Adults = dto.Adults, Children = dto.Children,
            UnitPricePerNight = unit.BasePricePerNight, TotalAmount = total, AdvancePercentageSnapshot = resort.AdvancePercentage,
            AdvanceAmount = advance, BalanceAmount = total - advance
        };
        db.ResortBookings.Add(row);
        await db.SaveChangesAsync();
        db.AdminNotifications.Add(new AdminNotification { Title = "New resort booking", Message = $"{row.CustomerName} requested {row.Quantity} × {row.UnitName} at {row.ResortName}, advance ₹{row.AdvanceAmount:N2}.", Type = "ResortBooking", RelatedEntityId = row.Id, ReferenceId = row.ReferenceId, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await adminNotifier.SendAsync("New resort booking", $"{row.CustomerName}: {row.ResortName}, {row.CheckIn:dd MMM}–{row.CheckOut:dd MMM}; advance ₹{row.AdvanceAmount:N2}.", row.ReferenceId);
        return Ok(row);
    }

    [Authorize]
    [HttpPost("{id:int}/payment")]
    public async Task<IActionResult> SubmitPayment(int id, [FromBody] SubmitResortPaymentDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var row = await db.ResortBookings.SingleOrDefaultAsync(x => x.Id == id && x.FirebaseUid == uid);
        if (row == null) return NotFound();
        if (row.PaymentStatus == "Payment Confirmed" || row.BookingStatus == "Confirmed") return Conflict("This booking payment is already confirmed.");
        if (row.BookingStatus == "Cancelled") return Conflict("This booking has been cancelled.");
        if (string.IsNullOrWhiteSpace(dto.UpiTransactionReference)) return BadRequest("Enter the UPI transaction reference.");
        var unit = await db.ResortAccommodationUnits.AsNoTracking().SingleOrDefaultAsync(x => x.Id == row.AccommodationUnitId);
        if (unit == null) return Conflict("The selected accommodation is no longer available.");
        var occupied = await db.ResortBookings.Where(x => x.Id != row.Id && x.AccommodationUnitId == row.AccommodationUnitId &&
            (x.PaymentStatus == "Payment Verification Pending" || x.PaymentStatus == "Payment Confirmed") &&
            x.CheckIn < row.CheckOut && x.CheckOut > row.CheckIn).SumAsync(x => (int?)x.Quantity) ?? 0;
        if (occupied + row.Quantity > unit.TotalUnits) return Conflict("This accommodation has become unavailable for the selected dates. Please contact our team before paying.");
        row.UpiTransactionReference = dto.UpiTransactionReference.Trim();
        row.PaymentScreenshotUrl = dto.PaymentScreenshotUrl?.Trim();
        row.PaymentStatus = "Payment Verification Pending";
        row.BookingStatus = "Payment Verification Pending";
        row.AdminNote = null;
        row.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        db.AdminNotifications.Add(new AdminNotification { Title = "Resort payment submitted", Message = $"{row.ReferenceId}: ₹{row.AdvanceAmount:N2} submitted for verification by {row.CustomerName}.", Type = "ResortBooking", RelatedEntityId = row.Id, ReferenceId = row.ReferenceId, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await adminNotifier.SendAsync("Resort payment submitted", $"{row.ReferenceId}: ₹{row.AdvanceAmount:N2} payment submitted for verification.", row.ReferenceId);
        return Ok(row);
    }


    [Authorize]
    [HttpPost("{id:int}/cancel")]
    public async Task<IActionResult> Cancel(int id)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var row = await db.ResortBookings.SingleOrDefaultAsync(x => x.Id == id && x.FirebaseUid == uid);
        if (row == null) return NotFound();
        if (row.PaymentStatus == "Payment Confirmed" || row.BookingStatus == "Confirmed" || row.PaymentStatus == "Payment Verification Pending" || !string.IsNullOrWhiteSpace(row.UpiTransactionReference))
            return Conflict("A booking with submitted or confirmed payment cannot be cancelled online. Please contact Saha-yak support.");
        if (row.BookingStatus == "Cancelled") return Ok(row);
        row.BookingStatus = "Cancelled";
        row.PaymentStatus = "Cancelled";
        row.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        db.AdminNotifications.Add(new AdminNotification { Title = "Resort booking cancelled", Message = $"{row.CustomerName} cancelled resort booking {row.ReferenceId} for {row.ResortName}.", Type = "ResortBooking", RelatedEntityId = row.Id, ReferenceId = row.ReferenceId, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await adminNotifier.SendAsync("Resort booking cancelled", $"{row.CustomerName} cancelled booking {row.ReferenceId} at {row.ResortName}.", row.ReferenceId);
        return Ok(row);
    }

    [Authorize]
    [HttpGet("mine")]
    public async Task<IActionResult> Mine()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        return Ok(await db.ResortBookings.AsNoTracking().Where(x => x.FirebaseUid == uid).OrderByDescending(x => x.CreatedAt).ToListAsync());
    }

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> AdminList()
    {
        if (!IsAdmin) return Forbid();
        return Ok(await db.ResortBookings.AsNoTracking().OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync());
    }

    [Authorize]
    [HttpPut("admin/{id:int}/payment")]
    public async Task<IActionResult> VerifyPayment(int id, [FromBody] VerifyResortPaymentDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (dto.Status != "Payment Confirmed" && dto.Status != "Payment Rejected") return BadRequest("Choose Payment Confirmed or Payment Rejected.");
        var row = await db.ResortBookings.SingleOrDefaultAsync(x => x.Id == id);
        if (row == null) return NotFound();
        if (row.BookingStatus == "Cancelled") return Conflict("A cancelled booking cannot be confirmed.");
        if (string.IsNullOrWhiteSpace(row.UpiTransactionReference)) return Conflict("Customer has not submitted payment details.");
        row.PaymentStatus = dto.Status;
        row.BookingStatus = dto.Status == "Payment Confirmed" ? "Confirmed" : "Payment Rejected";
        row.AdminNote = dto.Reason?.Trim();
        row.UpdatedAt = DateTime.UtcNow;
        db.AdminActivityLogs.Add(new AdminActivityLog { ActorFirebaseUid = FirebaseUid ?? "admin", Action = "Verified resort payment", EntityType = "ResortBooking", EntityId = row.Id.ToString(), Summary = $"{row.ReferenceId} marked {dto.Status}", CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await adminNotifier.SendAsync(dto.Status == "Payment Confirmed" ? "Resort payment confirmed" : "Resort payment rejected", $"{row.ReferenceId}: {dto.Status}.", row.ReferenceId);
        return Ok(row);
    }
}

public class CreateResortBookingDto
{
    [Range(1, int.MaxValue)] public int ResortListingId { get; set; }
    [Range(1, int.MaxValue)] public int AccommodationUnitId { get; set; }
    [Required, MaxLength(100)] public string CustomerName { get; set; } = "";
    [Required, Phone, MaxLength(20)] public string Phone { get; set; } = "";
    public DateTime CheckIn { get; set; }
    public DateTime CheckOut { get; set; }
    [Range(1, 30)] public int Quantity { get; set; } = 1;
    [Range(1, 50)] public int Adults { get; set; } = 1;
    [Range(0, 50)] public int Children { get; set; }
}
public class SubmitResortPaymentDto
{
    [Required, MaxLength(100)] public string UpiTransactionReference { get; set; } = "";
    [MaxLength(1000)] public string? PaymentScreenshotUrl { get; set; }
}
public class VerifyResortPaymentDto
{
    [Required, MaxLength(32)] public string Status { get; set; } = "";
    [MaxLength(500)] public string? Reason { get; set; }
}
public class UpdateResortPaymentSettingsDto
{
    [Required, MaxLength(120)] public string PayeeName { get; set; } = "Saha-yak";
    [MaxLength(120)] public string UpiId { get; set; } = "";
    [MaxLength(1000)] public string QrImageUrl { get; set; } = "";
}
