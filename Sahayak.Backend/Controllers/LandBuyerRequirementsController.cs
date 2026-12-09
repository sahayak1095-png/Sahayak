using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/land-requirements")]
[Authorize]
public class LandBuyerRequirementsController(SahayakContext db) : ControllerBase
{
    private bool IsAdmin => User.HasClaim("admin", "true");

    [AllowAnonymous]
    [EnableRateLimiting("PublicLeadSubmission")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateLandBuyerRequirementDto dto)
    {
        // Honeypot field: silently accept bot submissions without storing them.
        if (!string.IsNullOrWhiteSpace(dto.Website)) return Ok(new { submitted = true });
        if (!ModelState.IsValid) return ValidationProblem(ModelState);
        var allowedTypes = new[] { "Agricultural land", "Residential plot", "House / Villa", "Commercial property", "Any property" };
        if (!allowedTypes.Contains(dto.PropertyType)) return BadRequest("Select a valid property type.");
        var item = new LandBuyerRequirement
        {
            Name = dto.Name.Trim(), Phone = dto.Phone.Trim(), PropertyType = dto.PropertyType,
            PreferredLocation = dto.PreferredLocation.Trim(), Budget = dto.Budget?.Trim() ?? "",
            PropertySize = dto.PropertySize?.Trim() ?? "", Purpose = dto.Purpose?.Trim() ?? "",
            AdditionalRequirements = dto.AdditionalRequirements?.Trim() ?? ""
        };
        db.LandBuyerRequirements.Add(item);
        await db.SaveChangesAsync();
        return Ok(new { submitted = true, item.Id, item.CreatedAt });
    }

    [HttpGet("admin")]
    public async Task<IActionResult> AdminList([FromQuery] string status = "All")
    {
        if (!IsAdmin) return Forbid();
        var query = db.LandBuyerRequirements.AsNoTracking().AsQueryable();
        if (status != "All") query = query.Where(x => x.Status == status);
        var rows = await query.OrderByDescending(x => x.CreatedAt).Take(300)
            .Select(x => new { x.Id, x.Name, x.Phone, x.PropertyType, x.PreferredLocation, x.Budget,
                x.PropertySize, x.Purpose, x.AdditionalRequirements, x.Status, x.CreatedAt, x.UpdatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [HttpPut("admin/{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, [FromBody] UpdateLandBuyerRequirementStatusDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!new[] { "New", "Contacted", "Property Shared", "Closed" }.Contains(dto.Status))
            return BadRequest("Unsupported buyer requirement status.");
        var item = await db.LandBuyerRequirements.FindAsync(id);
        if (item == null) return NotFound();
        item.Status = dto.Status;
        item.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.Status, item.UpdatedAt });
    }
}