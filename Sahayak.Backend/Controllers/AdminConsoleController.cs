using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/admin-console")]
[Authorize]
public class AdminConsoleController(SahayakContext db) : ControllerBase
{
    private bool IsAdmin => User.HasClaim("admin", "true");

    [HttpGet("users")]
    public async Task<IActionResult> Users([FromQuery] string? search, [FromQuery] string? role)
    {
        if (!IsAdmin) return Forbid();
        var query = db.MarketplaceUsers.AsNoTracking().Include(x => x.Roles).AsQueryable();
        if (!string.IsNullOrWhiteSpace(role) && role != "All")
            query = query.Where(x => x.Roles.Any(r => r.Role == role));
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(x => x.DisplayName.ToLower().Contains(term) || x.Phone.Contains(term) ||
                x.FirebaseUid.ToLower().Contains(term));
        }
        var users = await query.OrderByDescending(x => x.CreatedAt).Take(250)
            .Select(x => new
            {
                x.Id, x.FirebaseUid, x.DisplayName, x.Phone,
                Roles = x.Roles.Select(r => r.Role).ToList(),
                x.CreatedAt, x.UpdatedAt,
                SellerStatus = x.SellerStatus,
                SellerVerificationStatus = x.SellerVerificationStatus
            }).ToListAsync();
        return Ok(users);
    }

    [HttpGet("reports")]
    public async Task<IActionResult> Reports()
    {
        if (!IsAdmin) return Forbid();
        var now = DateTime.UtcNow;
        var monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var users = db.MarketplaceUsers.AsNoTracking();
        var roles = db.MarketplaceUserRoles.AsNoTracking();
        var requests = db.ServiceRequests.AsNoTracking();
        var properties = db.PropertyListings.AsNoTracking();
        var requestStatuses = await requests.GroupBy(x => x.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() }).ToListAsync();
        var propertyStatuses = await properties.GroupBy(x => x.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() }).ToListAsync();
        return Ok(new
        {
            generatedAt = now,
            users = new
            {
                total = await users.CountAsync(),
                newThisMonth = await users.CountAsync(x => x.CreatedAt >= monthStart),
                customers = await roles.CountAsync(x => x.Role == "Customer"),
                providers = await roles.CountAsync(x => x.Role == "Provider"),
                sellers = await roles.CountAsync(x => x.Role == "Seller" || x.Role == "Agent")
            },
            serviceRequests = new
            {
                total = await requests.CountAsync(),
                statuses = requestStatuses
            },
            properties = new
            {
                total = await properties.CountAsync(),
                statuses = propertyStatuses
            },
            propertyEnquiries = await db.PropertyEnquiries.CountAsync(),
            propertyVisits = await db.PropertyVisits.CountAsync(),
            providerVerificationPending = await db.ServiceProviderProfiles.CountAsync(x => x.VerificationStatus == "Pending"),
            sellerVerificationPending = await users.CountAsync(x => x.Roles.Any(r => r.Role == "Seller" || r.Role == "Agent") && x.SellerVerificationStatus == "Pending")
        });
    }

    [HttpGet("activity")]
    public async Task<IActionResult> Activity([FromQuery] int limit = 100)
    {
        if (!IsAdmin) return Forbid();
        limit = Math.Clamp(limit, 1, 250);
        var rows = await db.AdminActivityLogs.AsNoTracking()
            .OrderByDescending(x => x.CreatedAt).Take(limit)
            .Select(x => new
            {
                x.Id, x.ActorFirebaseUid, x.Action, x.EntityType, x.EntityId, x.Summary, x.CreatedAt
            }).ToListAsync();
        return Ok(rows);
    }
}
