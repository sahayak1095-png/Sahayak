using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/favorites")]
[Authorize]
public class FavoritesController(SahayakContext db) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

    [HttpGet("mine")]
    public async Task<IActionResult> Mine()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var rows = await db.SavedMarketplaceFavorites.AsNoTracking()
            .Where(x => x.FirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new { x.Id, x.ItemType, x.ItemId, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpPost]
    public async Task<IActionResult> Save([FromBody] SaveFavoriteDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var itemType = (dto.ItemType ?? string.Empty).Trim();
        var itemId = (dto.ItemId ?? string.Empty).Trim();
        if (itemType is not ("Property" or "Service")) return BadRequest("Item type must be Property or Service.");
        if (itemId.Length == 0 || itemId.Length > 100) return BadRequest("A valid item ID is required.");

        if (itemType == "Property")
        {
            if (!int.TryParse(itemId, out var propertyId) ||
                !await db.PropertyListings.AnyAsync(x => x.Id == propertyId && x.Status == "Published"))
                return NotFound("This property is no longer available.");
        }
        else
        {
            if (!int.TryParse(itemId, out var serviceId) ||
                !await db.ServiceItems.AnyAsync(x => x.Id == serviceId))
                return NotFound("This service is no longer available.");
        }

        var existing = await db.SavedMarketplaceFavorites.SingleOrDefaultAsync(x =>
            x.FirebaseUid == uid && x.ItemType == itemType && x.ItemId == itemId);
        if (existing != null) return Ok(new { existing.Id, existing.ItemType, existing.ItemId, existing.CreatedAt });
        var favorite = new SavedMarketplaceFavorite { FirebaseUid = uid, ItemType = itemType, ItemId = itemId, CreatedAt = DateTime.UtcNow };
        db.SavedMarketplaceFavorites.Add(favorite);
        await db.SaveChangesAsync();
        return Ok(new { favorite.Id, favorite.ItemType, favorite.ItemId, favorite.CreatedAt });
    }

    [HttpDelete]
    public async Task<IActionResult> Remove([FromQuery] string itemType, [FromQuery] string itemId)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var favorite = await db.SavedMarketplaceFavorites.SingleOrDefaultAsync(x =>
            x.FirebaseUid == uid && x.ItemType == itemType && x.ItemId == itemId);
        if (favorite == null) return NoContent();
        db.SavedMarketplaceFavorites.Remove(favorite);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

public class SaveFavoriteDto
{
    [Required, MaxLength(20)] public string ItemType { get; set; } = string.Empty;
    [Required, MaxLength(100)] public string ItemId { get; set; } = string.Empty;
}