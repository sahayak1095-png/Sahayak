using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/famous-places")]
public class FamousPlacesController(SahayakContext db) : ControllerBase
{
    private bool IsAdmin => User.HasClaim("admin", "true");

    [HttpGet]
    public async Task<IActionResult> Published()
    {
        await EnsureLegacyPlaces();
        var rows = await db.FamousPlaces.AsNoTracking().Where(x => x.Status == "Published")
            .OrderBy(x => x.SortOrder).ThenBy(x => x.Name).ToListAsync();
        return Ok(rows);
    }

    [Authorize]
    [HttpGet("admin")]
    public async Task<IActionResult> AdminList()
    {
        if (!IsAdmin) return Forbid();
        await EnsureLegacyPlaces();
        return Ok(await db.FamousPlaces.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.Name).ToListAsync());
    }

    [Authorize]
    [HttpPost("admin")]
    public async Task<IActionResult> Create([FromBody] FamousPlaceInput input)
    {
        if (!IsAdmin) return Forbid();
        var error = Validate(input); if (error != null) return BadRequest(error);
        var place = Apply(new FamousPlace(), input);
        db.FamousPlaces.Add(place);
        await db.SaveChangesAsync();
        return Ok(place);
    }

    [Authorize]
    [HttpPut("admin/{id:int}")]
    public async Task<IActionResult> Update(int id, [FromBody] FamousPlaceInput input)
    {
        if (!IsAdmin) return Forbid();
        var error = Validate(input); if (error != null) return BadRequest(error);
        var place = await db.FamousPlaces.FindAsync(id);
        if (place == null) return NotFound();
        Apply(place, input);
        place.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(place);
    }

    [Authorize]
    [HttpDelete("admin/{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        if (!IsAdmin) return Forbid();
        var place = await db.FamousPlaces.FindAsync(id);
        if (place == null) return NotFound();
        db.FamousPlaces.Remove(place);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static string? Validate(FamousPlaceInput input)
    {
        if (string.IsNullOrWhiteSpace(input.Name) || input.Name.Trim().Length < 2) return "Enter a place name.";
        if (string.IsNullOrWhiteSpace(input.Area)) return "Enter the area or town.";
        if (string.IsNullOrWhiteSpace(input.Category)) return "Choose a category.";
        if (input.Images.Count > 20) return "Add up to 20 photos per place.";
        if (input.Images.Any(x => string.IsNullOrWhiteSpace(x) || x.Length > 1000)) return "One or more photo URLs are invalid.";
        if (!string.IsNullOrWhiteSpace(input.CoverImageUrl) && !input.Images.Contains(input.CoverImageUrl)) return "Choose the cover photo from the uploaded gallery.";
        if (!string.IsNullOrWhiteSpace(input.GoogleMapsUrl) && !Uri.TryCreate(input.GoogleMapsUrl, UriKind.Absolute, out _)) return "Enter a valid Google Maps URL.";
        return null;
    }

    private static FamousPlace Apply(FamousPlace place, FamousPlaceInput input)
    {
        place.Name = input.Name.Trim(); place.Area = input.Area.Trim(); place.Category = input.Category.Trim();
        place.Description = input.Description?.Trim() ?? ""; place.FamousFor = input.FamousFor?.Trim() ?? "";
        place.KannadaDescription = input.KannadaDescription?.Trim() ?? ""; place.KannadaFamousFor = input.KannadaFamousFor?.Trim() ?? "";
        place.ImagesJson = JsonSerializer.Serialize(input.Images ?? new());
        place.CoverImageUrl = input.CoverImageUrl?.Trim() ?? input.Images?.FirstOrDefault() ?? "";
        place.GoogleMapsUrl = input.GoogleMapsUrl?.Trim() ?? "";
        place.Status = input.Publish ? "Published" : "Draft";
        place.SortOrder = input.SortOrder;
        return place;
    }

    private async Task EnsureLegacyPlaces()
    {
        if (await db.FamousPlaces.AnyAsync()) return;
        var legacy = new[]
        {
            new FamousPlace { Name="Om Beach", Area="Gokarna", Category="Beach", Description="A beautiful twin-cove shoreline known for its natural Om-like shape, rocky headlands and sunset views.", FamousFor="Its naturally Om-shaped coastline, beach walks, boat rides and spectacular sunsets.", KannadaDescription="ಓಂ ಆಕಾರದ ಕರಾವಳಿ, ಕಲ್ಲಿನ ತೀರಗಳು ಮತ್ತು ಸುಂದರ ಸೂರ್ಯಾಸ್ತಕ್ಕೆ ಪ್ರಸಿದ್ಧವಾದ ಕಡಲತೀರ.", KannadaFamousFor="ಓಂ ಆಕಾರದ ಕಡಲತೀರ, ಬೋಟ್ ರೈಡ್ ಮತ್ತು ಸೂರ್ಯಾಸ್ತ.", ImagesJson=JsonSerializer.Serialize(new[]{"https://commons.wikimedia.org/wiki/Special:FilePath/Om_Beach,_Gokarna_(Sunset).jpg?width=1200"}), CoverImageUrl="https://commons.wikimedia.org/wiki/Special:FilePath/Om_Beach,_Gokarna_(Sunset).jpg?width=1200", GoogleMapsUrl="https://www.google.com/maps/search/?api=1&query=Om+Beach+Gokarna", Status="Published", SortOrder=1 },
            new FamousPlace { Name="Kudle Beach", Area="Gokarna", Category="Beach", Description="A wide, laid-back sandy beach framed by green hills, with a relaxed coastal atmosphere.", FamousFor="Long beach walks, cafés, swimming conditions when safe, and peaceful sunset views.", KannadaDescription="ಹಸಿರು ಬೆಟ್ಟಗಳಿಂದ ಸುತ್ತುವರಿದ ವಿಶಾಲವಾದ ಮರಳಿನ ಕಡಲತೀರ.", KannadaFamousFor="ಬೀಚ್ ವಾಕ್, ಕೆಫೆಗಳು ಮತ್ತು ಸುಂದರ ಸೂರ್ಯಾಸ್ತ.", ImagesJson=JsonSerializer.Serialize(new[]{"https://commons.wikimedia.org/wiki/Special:FilePath/Kudle_beach_gokarna.jpg?width=1200"}), CoverImageUrl="https://commons.wikimedia.org/wiki/Special:FilePath/Kudle_beach_gokarna.jpg?width=1200", GoogleMapsUrl="https://www.google.com/maps/search/?api=1&query=Kudle+Beach+Gokarna", Status="Published", SortOrder=2 },
            new FamousPlace { Name="Yana Caves", Area="Yana", Category="Nature & Trek", Description="Dramatic dark limestone monoliths rise from the evergreen forests of the Western Ghats.", FamousFor="Bhairaveshwara and Mohini rock formations, the cave shrine and forest trekking.", KannadaDescription="ಪಶ್ಚಿಮ ಘಟ್ಟದ ದಟ್ಟ ಕಾಡಿನ ಮಧ್ಯೆ ಎತ್ತರವಾಗಿ ಕಾಣುವ ಕಪ್ಪು ಸುಣ್ಣದ ಕಲ್ಲಿನ ಶಿಲಾರಚನೆಗಳು.", KannadaFamousFor="ಭೈರವೇಶ್ವರ ಮತ್ತು ಮೋಹಿನಿ ಶಿಖರಗಳು, ಗುಹಾ ದೇವಾಲಯ ಮತ್ತು ಟ್ರೆಕ್ಕಿಂಗ್.", ImagesJson=JsonSerializer.Serialize(new[]{"https://commons.wikimedia.org/wiki/Special:FilePath/Yana_Rocks_Karnataka_India.jpg?width=1200"}), CoverImageUrl="https://commons.wikimedia.org/wiki/Special:FilePath/Yana_Rocks_Karnataka_India.jpg?width=1200", GoogleMapsUrl="https://www.google.com/maps/search/?api=1&query=Yana+Caves+Karnataka", Status="Published", SortOrder=3 },
            new FamousPlace { Name="Mirjan Fort", Area="Mirjan, Kumta", Category="Heritage", Description="A historic laterite fort surrounded by greenery, with gateways, bastions and old water structures.", FamousFor="Its 16th-century heritage, impressive laterite walls and association with Queen Chennabhairadevi.", KannadaDescription="ಹಸಿರಿನಿಂದ ಆವೃತವಾದ ಪುರಾತನ ಕೆಂಪು ಮಣ್ಣಿನ ಕೋಟೆ; ಸುಂದರ ಕೋಟೆಗೋಡೆಗಳು ಮತ್ತು ಬಾಗಿಲುಗಳಿಗೆ ಪ್ರಸಿದ್ಧ.", KannadaFamousFor="16ನೇ ಶತಮಾನದ ಇತಿಹಾಸ ಮತ್ತು ರಾಣಿ ಚೆನ್ನಭೈರಾದೇವಿಯ ಸಂಬಂಧ.", ImagesJson=JsonSerializer.Serialize(new[]{"https://commons.wikimedia.org/wiki/Special:FilePath/Mirjan_fort_1.jpg?width=1200"}), CoverImageUrl="https://commons.wikimedia.org/wiki/Special:FilePath/Mirjan_fort_1.jpg?width=1200", GoogleMapsUrl="https://www.google.com/maps/search/?api=1&query=Mirjan+Fort+Kumta", Status="Published", SortOrder=4 },
            new FamousPlace { Name="Apsarakonda Falls", Area="Apsarakonda, Honnavar", Category="Waterfall", Description="A scenic waterfall tucked into a green hillside close to the Arabian Sea.", FamousFor="The seasonal waterfall, viewpoint, nearby beach and lush monsoon scenery.", KannadaDescription="ಅರಬ್ಬೀ ಸಮುದ್ರದ ಸಮೀಪ ಹಸಿರು ಬೆಟ್ಟದ ನಡುವೆ ಇರುವ ಸುಂದರ ಜಲಪಾತ.", KannadaFamousFor="ಜಲಪಾತ, ವೀಕ್ಷಣಾ ಸ್ಥಳ, ಹತ್ತಿರದ ಕಡಲತೀರ ಮತ್ತು ಮಳೆಗಾಲದ ಹಸಿರು.", ImagesJson=JsonSerializer.Serialize(new[]{"https://commons.wikimedia.org/wiki/Special:FilePath/Apsarakonda_Falls.jpg?width=1200"}), CoverImageUrl="https://commons.wikimedia.org/wiki/Special:FilePath/Apsarakonda_Falls.jpg?width=1200", GoogleMapsUrl="https://www.google.com/maps/search/?api=1&query=Apsarakonda+Falls+Honnavar", Status="Published", SortOrder=5 },
            new FamousPlace { Name="Vibhooti Falls", Area="Near Yana, Ankola", Category="Waterfall", Description="A beautiful cascade set among the forested Western Ghats, reached by a short walk from the access area.", FamousFor="Clear flowing water, natural rock pools and a refreshing forest setting.", KannadaDescription="ಪಶ್ಚಿಮ ಘಟ್ಟದ ಕಾಡಿನ ನಡುವೆ ಹರಿಯುವ ಸುಂದರ ಜಲಪಾತ.", KannadaFamousFor="ಸ್ವಚ್ಛ ನೀರು, ನೈಸರ್ಗಿಕ ಬಂಡೆಗಳು ಮತ್ತು ಕಾಡಿನ ವಾತಾವರಣ.", ImagesJson=JsonSerializer.Serialize(new[]{"https://commons.wikimedia.org/wiki/Special:FilePath/Vibhooti_Falls_-_Ankola.jpg?width=1200"}), CoverImageUrl="https://commons.wikimedia.org/wiki/Special:FilePath/Vibhooti_Falls_-_Ankola.jpg?width=1200", GoogleMapsUrl="https://www.google.com/maps/search/?api=1&query=Vibhooti+Falls+Ankola", Status="Published", SortOrder=6 },
            new FamousPlace { Name="Murudeshwar Temple & Beach", Area="Murudeshwar", Category="Temple & Beach", Description="A striking seaside temple complex overlooking the Arabian Sea, with a long beach beside it.", FamousFor="The towering Shiva statue, Raja Gopura viewpoint, temple and coastal sunsets.", KannadaDescription="ಅರಬ್ಬೀ ಸಮುದ್ರದ ತೀರದಲ್ಲಿರುವ ಪ್ರಸಿದ್ಧ ದೇವಾಲಯ ಮತ್ತು ಕಡಲತೀರ.", KannadaFamousFor="ಎತ್ತರದ ಶಿವನ ಮೂರ್ತಿ, ರಾಜಗೋಪುರದ ನೋಟ ಮತ್ತು ಸಮುದ್ರ ತೀರ.", ImagesJson=JsonSerializer.Serialize(new[]{"https://commons.wikimedia.org/wiki/Special:FilePath/Drone_view_of_Murudeshwara_Temple.jpg?width=1200"}), CoverImageUrl="https://commons.wikimedia.org/wiki/Special:FilePath/Drone_view_of_Murudeshwara_Temple.jpg?width=1200", GoogleMapsUrl="https://www.google.com/maps/search/?api=1&query=Murudeshwar+Temple", Status="Published", SortOrder=7 },
            new FamousPlace { Name="Eco Beach", Area="Kasarkod, Honnavar", Category="Beach", Description="A peaceful, well-known coastal stretch with a natural setting and wide sandy shoreline.", FamousFor="Its clean beach environment, coastal walks and relaxed family outings.", KannadaDescription="ನೈಸರ್ಗಿಕ ವಾತಾವರಣ ಮತ್ತು ವಿಶಾಲ ಮರಳಿನ ತೀರ ಹೊಂದಿರುವ ಶಾಂತ ಕಡಲತೀರ.", KannadaFamousFor="ಸ್ವಚ್ಛ ಪರಿಸರ, ಕಡಲತೀರದ ನಡಿಗೆ ಮತ್ತು ಕುಟುಂಬದ ವಿಹಾರ.", ImagesJson=JsonSerializer.Serialize(new[]{"https://commons.wikimedia.org/wiki/Special:FilePath/Eco_beach,_Honavara.jpg?width=1200"}), CoverImageUrl="https://commons.wikimedia.org/wiki/Special:FilePath/Eco_beach,_Honavara.jpg?width=1200", GoogleMapsUrl="https://www.google.com/maps/search/?api=1&query=Eco+Beach+Kasarkod+Honnavar", Status="Published", SortOrder=8 }
        };
        db.FamousPlaces.AddRange(legacy);
        await db.SaveChangesAsync();
    }
}

public class FamousPlaceInput
{
    [Required, MaxLength(160)] public string Name { get; set; } = "";
    [Required, MaxLength(160)] public string Area { get; set; } = "";
    [Required, MaxLength(80)] public string Category { get; set; } = "Nature";
    [MaxLength(1200)] public string Description { get; set; } = "";
    [MaxLength(3000)] public string FamousFor { get; set; } = "";
    [MaxLength(1200)] public string KannadaDescription { get; set; } = "";
    [MaxLength(3000)] public string KannadaFamousFor { get; set; } = "";
    public List<string> Images { get; set; } = new();
    public string CoverImageUrl { get; set; } = "";
    [MaxLength(1000)] public string GoogleMapsUrl { get; set; } = "";
    public bool Publish { get; set; }
    public int SortOrder { get; set; }
}
