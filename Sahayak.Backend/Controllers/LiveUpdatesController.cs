using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/live-updates")]
public class LiveUpdatesController(SahayakContext db) : ControllerBase
{
    private bool IsAdmin => User.HasClaim("admin", "true");

    [HttpGet]
    public async Task<IActionResult> PublicList()
    {
        var rows = await db.LiveUpdates.AsNoTracking()
            .Where(x => x.IsPublished)
            .OrderByDescending(x => x.PublishedAt ?? x.CreatedAt)
            .Take(12)
            .Select(x => new { x.Id, x.Title, x.Description, x.ImageUrl, x.LinkUrl, x.Category, x.PublishedAt, x.CreatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> AdminList()
    {
        if (!IsAdmin) return Forbid();
        return Ok(await db.LiveUpdates.AsNoTracking()
            .OrderByDescending(x => x.UpdatedAt).ToListAsync());
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] ManageLiveUpdateDto dto)
    {
        if (!IsAdmin) return Forbid();
        var validation = Validate(dto);
        if (validation != null) return BadRequest(validation);
        var row = new LiveUpdate();
        Apply(row, dto);
        db.LiveUpdates.Add(row);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(AdminList), new { id = row.Id }, row);
    }

    [Authorize]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] ManageLiveUpdateDto dto)
    {
        if (!IsAdmin) return Forbid();
        var validation = Validate(dto);
        if (validation != null) return BadRequest(validation);
        var row = await db.LiveUpdates.FindAsync(id);
        if (row == null) return NotFound();
        Apply(row, dto);
        await db.SaveChangesAsync();
        return Ok(row);
    }

    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!IsAdmin) return Forbid();
        var row = await db.LiveUpdates.FindAsync(id);
        if (row == null) return NotFound();
        db.LiveUpdates.Remove(row);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static string? Validate(ManageLiveUpdateDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Title) || dto.Title.Trim().Length > 140) return "Title is required (maximum 140 characters).";
        if (string.IsNullOrWhiteSpace(dto.Description) || dto.Description.Trim().Length > 1200) return "Description is required (maximum 1,200 characters).";
        if (string.IsNullOrWhiteSpace(dto.Category) || dto.Category.Trim().Length > 40) return "Choose a valid category.";
        if ((dto.ImageUrl?.Length ?? 0) > 1000 || (dto.LinkUrl?.Length ?? 0) > 1000) return "Image and link URLs must be 1,000 characters or fewer.";
        foreach (var value in new[] { dto.ImageUrl, dto.LinkUrl }.Where(x => !string.IsNullOrWhiteSpace(x)))
            if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp))
                return "Image and link URLs must be valid HTTP or HTTPS addresses.";
        return null;
    }

    private static void Apply(LiveUpdate row, ManageLiveUpdateDto dto)
    {
        var wasPublished = row.IsPublished;
        row.Title = dto.Title.Trim();
        row.Description = dto.Description.Trim();
        row.Category = dto.Category.Trim();
        row.ImageUrl = string.IsNullOrWhiteSpace(dto.ImageUrl) ? null : dto.ImageUrl.Trim();
        row.LinkUrl = string.IsNullOrWhiteSpace(dto.LinkUrl) ? null : dto.LinkUrl.Trim();
        row.IsPublished = dto.IsPublished;
        if (dto.IsPublished && (!wasPublished || row.PublishedAt == null)) row.PublishedAt = DateTime.UtcNow;
        if (!dto.IsPublished) row.PublishedAt = null;
        row.UpdatedAt = DateTime.UtcNow;
    }
}

public class ManageLiveUpdateDto
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public string? LinkUrl { get; set; }
    public string Category { get; set; } = "Announcement";
    public bool IsPublished { get; set; }
}
