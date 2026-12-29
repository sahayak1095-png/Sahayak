using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;
using Sahayak.Backend.Services;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/land-buyer-requirements")]
public class LandBuyerRequirementsController(SahayakContext db, IAdminNotifier adminNotifier) : ControllerBase
{
    private bool IsAdmin => User.HasClaim("admin", "true");

    [AllowAnonymous]
    [HttpPost]
    public async Task<IActionResult> Create(CreateLandBuyerRequirementDto dto)
    {
        // Quietly accept bot submissions into the void when the hidden honeypot is filled.
        if (!string.IsNullOrWhiteSpace(dto.Website)) return Ok(new { accepted = true });
        var digits = new string(dto.Phone.Where(char.IsDigit).ToArray());
        if (digits.Length < 10 || digits.Length > 15) return BadRequest("Enter a valid mobile number.");
        var whatsappContact = new string((dto.WhatsApp ?? string.Empty).Where(char.IsDigit).ToArray());
        if (whatsappContact.Length > 0 && (whatsappContact.Length < 10 || whatsappContact.Length > 15))
            return BadRequest("Enter a valid WhatsApp number or leave it blank.");

        if (!Guid.TryParse(dto.IdempotencyKey, out _)) return BadRequest("A valid submission key is required. Please retry your enquiry.");
        var prior = await db.LandBuyerRequirements.AsNoTracking().SingleOrDefaultAsync(x => x.IdempotencyKey == dto.IdempotencyKey);
        if (prior != null) return Ok(new { prior.Id, prior.ReferenceId, prior.Status, prior.CreatedAt, alreadySubmitted = true });
        var item = new LandBuyerRequirement
        {
            IdempotencyKey = dto.IdempotencyKey,
            ReferenceId = "LB-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            Name = dto.Name.Trim(),
            Phone = digits,
            WhatsApp = whatsappContact,
            PreferredLocation = dto.PreferredLocation.Trim(),
            LandType = dto.LandType.Trim(),
            LandArea = dto.LandArea?.Trim() ?? string.Empty,
            LandAreaUnit = dto.LandAreaUnit?.Trim() ?? "Acre",
            Budget = dto.Budget?.Trim() ?? string.Empty,
            Purpose = dto.Purpose?.Trim() ?? string.Empty,
            Notes = dto.Notes?.Trim() ?? string.Empty,
            Status = "New",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        await using var transaction = await db.Database.BeginTransactionAsync();
        db.LandBuyerRequirements.Add(item);
        await db.SaveChangesAsync();
        db.AdminNotifications.Add(new AdminNotification
        {
            Title = "New buyer enquiry",
            Message = $"{item.Name} submitted a property requirement for {item.LandType} in {item.PreferredLocation}.",
            Type = "BuyerEnquiry",
            RelatedEntityId = item.Id,
            ReferenceId = item.ReferenceId,
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        try { await adminNotifier.SendAsync("New buyer enquiry", $"{item.Name} submitted a property requirement for {item.LandType} in {item.PreferredLocation}.", item.ReferenceId); }
        catch (Exception) { /* Enquiry and admin inbox record are already committed. */ }
        return Created("/api/land-buyer-requirements/" + item.Id, new { item.Id, item.ReferenceId, item.Status, item.CreatedAt });
    }

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> AdminList()
    {
        if (!IsAdmin) return Forbid();
        var items = await db.LandBuyerRequirements.AsNoTracking()
            .OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync();
        return Ok(items);
    }

    [Authorize]
    [HttpPut("admin/{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, UpdateLandBuyerRequirementStatusDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!new[] { "New", "Contacted", "Interested", "Closed" }.Contains(dto.Status))
            return BadRequest("Unsupported enquiry status.");
        var item = await db.LandBuyerRequirements.FindAsync(id);
        if (item == null) return NotFound();
        item.Status = dto.Status;
        item.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.Status });
    }
    [Authorize]
    [HttpDelete("admin/{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!IsAdmin) return Forbid();
        var item = await db.LandBuyerRequirements.FindAsync(id);
        if (item == null) return NotFound();
        db.LandBuyerRequirements.Remove(item);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

public class CreateLandBuyerRequirementDto
{
    [Required, MaxLength(64)] public string IdempotencyKey { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    [MaxLength(20)] public string? WhatsApp { get; set; }
    [Required, MaxLength(180)] public string PreferredLocation { get; set; } = string.Empty;
    [Required, MaxLength(40)] public string LandType { get; set; } = string.Empty;
    [MaxLength(60)] public string? LandArea { get; set; }
    [MaxLength(20)] public string? LandAreaUnit { get; set; }
    [MaxLength(100)] public string? Budget { get; set; }
    [MaxLength(60)] public string? Purpose { get; set; }
    [MaxLength(1500)] public string? Notes { get; set; }
    [MaxLength(200)] public string? Website { get; set; }
}

public class UpdateLandBuyerRequirementStatusDto
{
    [Required, MaxLength(20)] public string Status { get; set; } = string.Empty;
}
