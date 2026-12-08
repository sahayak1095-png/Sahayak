using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/reviews")]
public class ProviderReviewsController(SahayakContext db) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateProviderReviewDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();

        var booking = await db.ServiceRequests.SingleOrDefaultAsync(x => x.Id == dto.ServiceRequestId && x.FirebaseUid == uid);
        if (booking == null) return NotFound("The booking was not found in your account.");
        if (!string.Equals(booking.Status, "Completed", StringComparison.OrdinalIgnoreCase))
            return BadRequest("You can review a provider after the booking is completed.");
        if (string.IsNullOrWhiteSpace(booking.AssignedProviderFirebaseUid))
            return BadRequest("This booking does not have an assigned provider.");
        if (await db.ProviderReviews.AnyAsync(x => x.ServiceRequestId == booking.Id))
            return Conflict("You have already reviewed this booking.");

        var review = new ProviderReview
        {
            ServiceRequestId = booking.Id,
            ProviderFirebaseUid = booking.AssignedProviderFirebaseUid,
            CustomerFirebaseUid = uid,
            Rating = dto.Rating,
            Comment = (dto.Comment ?? string.Empty).Trim(),
            CreatedAt = DateTime.UtcNow
        };
        db.ProviderReviews.Add(review);
        await db.SaveChangesAsync();
        db.MarketplaceNotifications.Add(new MarketplaceNotification
        {
            RecipientFirebaseUid = booking.AssignedProviderFirebaseUid,
            Title = "You received a new review",
            Message = $"A customer rated your completed booking {booking.ReferenceId}.",
            Type = "Review",
            RelatedEntityType = "ProviderReview",
            RelatedEntityId = review.Id.ToString(),
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
        return Created($"/api/reviews/{review.Id}", new { review.Id, review.Rating, review.Comment, review.CreatedAt });
    }


    [Authorize]
    [HttpGet("mine")]
    public async Task<IActionResult> Mine()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var rows = await db.ProviderReviews.AsNoTracking()
            .Where(x => x.CustomerFirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new { x.Id, x.ServiceRequestId, x.ProviderFirebaseUid, x.Rating, x.Comment, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpGet("providers/{providerUid}")]
    public async Task<IActionResult> ProviderReviews(string providerUid)
    {
        if (string.IsNullOrWhiteSpace(providerUid) || providerUid.Length > 128) return BadRequest();
        var reviews = await (from review in db.ProviderReviews.AsNoTracking()
                             join customer in db.MarketplaceUsers.AsNoTracking()
                                 on review.CustomerFirebaseUid equals customer.FirebaseUid into customers
                             from customer in customers.DefaultIfEmpty()
                             where review.ProviderFirebaseUid == providerUid
                             orderby review.CreatedAt descending
                             select new
                             {
                                 review.Id,
                                 review.Rating,
                                 review.Comment,
                                 review.CreatedAt,
                                 ReviewerName = customer == null || string.IsNullOrWhiteSpace(customer.DisplayName) ? "Saha-yak customer" : customer.DisplayName
                             }).Take(100).ToListAsync();
        var summary = await db.ProviderReviews.AsNoTracking()
            .Where(x => x.ProviderFirebaseUid == providerUid)
            .GroupBy(x => x.ProviderFirebaseUid)
            .Select(group => new { AverageRating = group.Average(x => (double)x.Rating), ReviewCount = group.Count() })
            .SingleOrDefaultAsync();
        return Ok(new { averageRating = summary?.AverageRating ?? 0, reviewCount = summary?.ReviewCount ?? 0, reviews });
    }
}

public class CreateProviderReviewDto
{
    [Range(1, int.MaxValue)] public int ServiceRequestId { get; set; }
    [Range(1, 5)] public int Rating { get; set; }
    [MaxLength(1000)] public string? Comment { get; set; }
}