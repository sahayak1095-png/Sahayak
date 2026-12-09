using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/payments")]
[Authorize]
public class PaymentsController(SahayakContext db) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    private bool IsAdmin => User.HasClaim("admin", "true");

    [HttpGet("mine")]
    public async Task<IActionResult> Mine()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var rows = await (from booking in db.ServiceRequests.AsNoTracking()
                          where booking.FirebaseUid == uid
                          join payment in db.ServicePayments.AsNoTracking() on booking.Id equals payment.ServiceRequestId into paymentRows
                          from payment in paymentRows.DefaultIfEmpty()
                          orderby booking.SubmittedAt descending
                          select new
                          {
                              serviceRequestId = booking.Id,
                              booking.ReferenceId,
                              booking.Status,
                              PaymentStatus = payment == null ? "Unpaid" : payment.Status,
                              Amount = payment == null ? (decimal?)null : payment.Amount,
                              Method = payment == null ? null : payment.Method,
                              TransactionReference = payment == null ? null : payment.TransactionReference,
                              UpdatedAt = payment == null ? booking.UpdatedAt : payment.UpdatedAt
                          }).Take(100).ToListAsync();
        return Ok(rows);
    }

    [HttpGet("admin")]
    public async Task<IActionResult> AdminList([FromQuery] string status = "All")
    {
        if (!IsAdmin) return Forbid();
        var rows = await (from booking in db.ServiceRequests.AsNoTracking()
                          join payment in db.ServicePayments.AsNoTracking() on booking.Id equals payment.ServiceRequestId into paymentRows
                          from payment in paymentRows.DefaultIfEmpty()
                          join customer in db.MarketplaceUsers.AsNoTracking() on booking.FirebaseUid equals customer.FirebaseUid into customerRows
                          from customer in customerRows.DefaultIfEmpty()
                          select new
                          {
                              serviceRequestId = booking.Id,
                              booking.ReferenceId,
                              booking.Status,
                              CustomerName = customer == null ? booking.Name : customer.DisplayName,
                              CustomerPhone = booking.Phone,
                              PaymentStatus = payment == null ? "Unpaid" : payment.Status,
                              Amount = payment == null ? (decimal?)null : payment.Amount,
                              Method = payment == null ? null : payment.Method,
                              TransactionReference = payment == null ? null : payment.TransactionReference,
                              AdminNote = payment == null ? null : payment.AdminNote,
                              UpdatedAt = payment == null ? booking.UpdatedAt : payment.UpdatedAt
                          }).OrderByDescending(x => x.UpdatedAt).Take(250).ToListAsync();
        var filtered = status == "All" ? rows : rows.Where(x => x.PaymentStatus == status).ToList();
        return Ok(filtered);
    }

    [HttpPut("admin/{serviceRequestId:int}")]
    public async Task<IActionResult> Update(int serviceRequestId, [FromBody] UpdateServicePaymentDto dto)
    {
        if (!IsAdmin) return Forbid();
        var validStatuses = new[] { "Unpaid", "Pending Verification", "Paid", "Refund Due", "Refunded", "Failed" };
        var validMethods = new[] { "Cash", "UPI", "Bank Transfer", "Online", "Other" };
        if (!validStatuses.Contains(dto.Status)) return BadRequest("Unsupported payment status.");
        if (!string.IsNullOrWhiteSpace(dto.Method) && !validMethods.Contains(dto.Method)) return BadRequest("Unsupported payment method.");
        if (dto.Amount < 0) return BadRequest("Payment amount cannot be negative.");
        if (dto.Status == "Paid" && dto.Amount != 99m)
            return BadRequest("A service booking can only be marked Paid after verifying the exact ₹99 booking fee.");
        if (dto.Status == "Refunded" && dto.Amount != 99m)
            return BadRequest("Record the full ₹99 booking fee refund before marking this payment Refunded.");
        var booking = await db.ServiceRequests.SingleOrDefaultAsync(x => x.Id == serviceRequestId);
        if (booking == null) return NotFound("Booking not found.");

        var payment = await db.ServicePayments.SingleOrDefaultAsync(x => x.ServiceRequestId == serviceRequestId);
        var now = DateTime.UtcNow;
        if (payment == null)
        {
            payment = new ServicePayment { ServiceRequestId = serviceRequestId, CreatedAt = now };
            db.ServicePayments.Add(payment);
        }
        payment.Status = dto.Status;
        payment.Amount = dto.Amount;
        payment.Method = string.IsNullOrWhiteSpace(dto.Method) ? null : dto.Method;
        payment.TransactionReference = string.IsNullOrWhiteSpace(dto.TransactionReference) ? null : dto.TransactionReference.Trim();
        payment.AdminNote = string.IsNullOrWhiteSpace(dto.AdminNote) ? null : dto.AdminNote.Trim();
        payment.UpdatedByFirebaseUid = FirebaseUid ?? string.Empty;
        payment.UpdatedAt = now;
        if (dto.Status == "Paid" && booking.Status == "Rejected")
            return BadRequest("A rejected booking cannot be marked paid. Process its refund instead.");
        if (dto.Status == "Paid" && booking.Status == "Payment Pending")
        {
            booking.Status = "New";
            booking.UpdatedAt = now;
        }
        if (dto.Status == "Refunded" && booking.Status != "Rejected")
            return BadRequest("A service booking can only be marked refunded after it has been rejected or cancelled.");

        if (!string.IsNullOrWhiteSpace(booking.FirebaseUid))
            db.MarketplaceNotifications.Add(new MarketplaceNotification
            {
                RecipientFirebaseUid = booking.FirebaseUid,
                Title = "Payment status updated",
                Message = $"Payment for booking {booking.ReferenceId} is now {dto.Status}.",
                Type = "Payment",
                RelatedEntityType = "ServicePayment",
                RelatedEntityId = serviceRequestId.ToString(),
                CreatedAt = now
            });
        await db.SaveChangesAsync();
        return Ok(new { serviceRequestId, payment.Status, payment.Amount, payment.Method, payment.TransactionReference, payment.UpdatedAt });
    }
}

public class UpdateServicePaymentDto
{
    [Required] public string Status { get; set; } = "Unpaid";
    [Range(0, 999999999)] public decimal? Amount { get; set; }
    [MaxLength(30)] public string? Method { get; set; }
    [MaxLength(120)] public string? TransactionReference { get; set; }
    [MaxLength(500)] public string? AdminNote { get; set; }
}