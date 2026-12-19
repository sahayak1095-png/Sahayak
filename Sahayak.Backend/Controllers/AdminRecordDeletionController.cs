using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Authorize]
[Route("api/admin/records")]
public class AdminRecordDeletionController(SahayakContext db) : ControllerBase
{
    private bool IsAdmin => User.HasClaim("admin", "true");

    [HttpDelete("property-listings/{id:int}")]
    public async Task<IActionResult> DeletePropertyListing(int id)
    {
        if (!IsAdmin) return Forbid();
        var listing = await db.PropertyListings.SingleOrDefaultAsync(x => x.Id == id);
        if (listing == null) return NotFound();
        if (await db.PropertyVisits.AnyAsync(x => x.PropertyListingId == id && (x.Status == "Confirmed" || x.Status == "Completed")))
            return Conflict("This property has a confirmed or completed visit. Cancel or resolve the visit before deleting the listing.");
        db.PropertyListings.Remove(listing);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("property-enquiries/{id:int}")]
    public async Task<IActionResult> DeletePropertyEnquiry(int id)
    {
        if (!IsAdmin) return Forbid();
        var row = await db.PropertyEnquiries.FindAsync(id);
        if (row == null) return NotFound();
        db.PropertyEnquiries.Remove(row);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("property-visits/{id:int}")]
    public async Task<IActionResult> DeletePropertyVisit(int id)
    {
        if (!IsAdmin) return Forbid();
        var row = await db.PropertyVisits.FindAsync(id);
        if (row == null) return NotFound();
        if (row.Status == "Confirmed" || row.Status == "Completed")
            return Conflict("A confirmed or completed property visit cannot be deleted. Cancel it first if appropriate.");
        db.PropertyVisits.Remove(row);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
