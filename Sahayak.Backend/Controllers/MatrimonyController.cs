using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/matrimony")]
public class MatrimonyController(SahayakContext db, IConfiguration configuration) : ControllerBase
{
    private string? Uid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
    private bool IsAdmin => User.HasClaim("admin", "true");
    private static int Age(DateTime dob)
    {
        var today = DateTime.UtcNow.Date;
        var age = today.Year - dob.Date.Year;
        if (dob.Date > today.AddYears(-age)) age--;
        return age;
    }

    private static object PublicProfile(MatrimonyProfile p) => new
    {
        p.Id, p.DisplayName, Age = Age(p.DateOfBirth), p.Gender, p.HeightCm, p.Education,
        p.Profession, p.City, p.State, p.NativePlace, p.LanguagesJson, p.About, p.PhotoUrl,
        p.PreferredAgeMin, p.PreferredAgeMax, p.PreferredCity, p.PreferredEducation
    };

    private static (decimal Amount, int Months)? Plan(string name) => name switch
    {
        "Basic" => (499m, 3),
        "Premium" => (999m, 6),
        "Elite" => (1999m, 12),
        _ => null
    };

    private bool ValidR2Url(string? value, string folder)
    {
        var baseUrl = configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        return !string.IsNullOrWhiteSpace(baseUrl) && !string.IsNullOrWhiteSpace(Uid) &&
            Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
            uri.Scheme == Uri.UriSchemeHttps &&
            value!.StartsWith($"{baseUrl}/{folder}/{Uid}/", StringComparison.OrdinalIgnoreCase);
    }

    [HttpGet("plans")]
    [AllowAnonymous]
    public IActionResult Plans() => Ok(new
    {
        plans = new[] {
            new { name = "Free", amount = 0, durationMonths = 0, interestLimit = 3 },
            new { name = "Basic", amount = 499, durationMonths = 3, interestLimit = 20 },
            new { name = "Premium", amount = 999, durationMonths = 6, interestLimit = 0 },
            new { name = "Elite", amount = 1999, durationMonths = 12, interestLimit = 0 }
        },
        payment = new {
            payeeName = configuration["MATRIMONY_PAYMENT_PAYEE_NAME"] ?? configuration["PROPERTY_PAYMENT_PAYEE_NAME"] ?? "",
            upiId = configuration["MATRIMONY_PAYMENT_UPI_ID"] ?? configuration["PROPERTY_PAYMENT_UPI_ID"] ?? "",
            qrImageUrl = configuration["MATRIMONY_PAYMENT_QR_IMAGE_URL"] ?? configuration["PROPERTY_PAYMENT_QR_IMAGE_URL"] ?? ""
        }
    });

    [HttpGet("profiles")]
    [AllowAnonymous]
    public async Task<IActionResult> Profiles([FromQuery] string? city, [FromQuery] int? minAge, [FromQuery] int? maxAge,
        [FromQuery] string? education, [FromQuery] string? gender, [FromQuery] int page = 1)
    {
        page = Math.Clamp(page, 1, 100);
        if ((minAge.HasValue && minAge.Value < 18) || (maxAge.HasValue && maxAge.Value > 100) || (minAge.HasValue && maxAge.HasValue && minAge.Value > maxAge.Value))
            return BadRequest("Enter a valid adult age range.");
        var query = db.MatrimonyProfiles.AsNoTracking()
            .Where(x => x.VerificationStatus == "Verified" && x.Status == "Active" && x.ConsentAccepted);
        if (!string.IsNullOrWhiteSpace(city)) query = query.Where(x => x.City.ToLower().Contains(city.Trim().ToLower()));
        if (!string.IsNullOrWhiteSpace(education)) query = query.Where(x => x.Education.ToLower().Contains(education.Trim().ToLower()));
        if (!string.IsNullOrWhiteSpace(gender)) query = query.Where(x => x.Gender == gender);
        var rows = await query.OrderByDescending(x => x.UpdatedAt).Take(500).ToListAsync();
        var filtered = rows.Where(x => (!minAge.HasValue || Age(x.DateOfBirth) >= minAge.Value) &&
            (!maxAge.HasValue || Age(x.DateOfBirth) <= maxAge.Value)).Skip((page - 1) * 24).Take(24);
        return Ok(filtered.Select(PublicProfile));
    }

    [Authorize]
    [HttpGet("recommendations")]
    public async Task<IActionResult> Recommendations()
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        var mine = await db.MatrimonyProfiles.AsNoTracking().SingleOrDefaultAsync(x => x.FirebaseUid == Uid);
        if (mine == null || mine.VerificationStatus != "Verified" || mine.Status != "Active")
            return BadRequest("Your profile must be approved before personalized matches are available.");
        var mineAge = Age(mine.DateOfBirth);
        var candidates = await db.MatrimonyProfiles.AsNoTracking()
            .Where(x => x.FirebaseUid != Uid && x.VerificationStatus == "Verified" && x.Status == "Active" && x.ConsentAccepted)
            .OrderByDescending(x => x.UpdatedAt).Take(500).ToListAsync();
        var matches = candidates.Where(x =>
            Age(x.DateOfBirth) >= mine.PreferredAgeMin && Age(x.DateOfBirth) <= mine.PreferredAgeMax &&
            mineAge >= x.PreferredAgeMin && mineAge <= x.PreferredAgeMax &&
            (string.IsNullOrWhiteSpace(mine.PreferredCity) || x.City.Contains(mine.PreferredCity, StringComparison.OrdinalIgnoreCase)) &&
            (string.IsNullOrWhiteSpace(x.PreferredCity) || mine.City.Contains(x.PreferredCity, StringComparison.OrdinalIgnoreCase)) &&
            (string.IsNullOrWhiteSpace(mine.PreferredEducation) || x.Education.Contains(mine.PreferredEducation, StringComparison.OrdinalIgnoreCase)) &&
            (string.IsNullOrWhiteSpace(x.PreferredEducation) || mine.Education.Contains(x.PreferredEducation, StringComparison.OrdinalIgnoreCase)))
            .Take(24);
        return Ok(matches.Select(PublicProfile));
    }

    [Authorize]
    [HttpGet("profiles/mine")]
    public async Task<IActionResult> MyProfile()
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        var profile = await db.MatrimonyProfiles.AsNoTracking().SingleOrDefaultAsync(x => x.FirebaseUid == Uid);
        return profile == null ? NotFound() : Ok(new
        {
            profile.Id, profile.DisplayName, profile.Gender, profile.DateOfBirth, profile.HeightCm,
            profile.Education, profile.Profession, profile.City, profile.State, profile.NativePlace,
            profile.LanguagesJson, profile.About, profile.PhotoUrl, profile.PreferredAgeMin,
            profile.PreferredAgeMax, profile.PreferredCity, profile.PreferredEducation,
            profile.VerificationStatus, profile.Status, profile.UpdatedAt
        });
    }

    [Authorize]
    [HttpPut("profiles/mine/visibility")]
    public async Task<IActionResult> SetVisibility(MatrimonyVisibilityDto dto)
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        var profile = await db.MatrimonyProfiles.SingleOrDefaultAsync(x => x.FirebaseUid == Uid);
        if (profile == null) return NotFound();
        if (profile.Status == "Suspended" && dto.Visible) return Forbid();
        profile.Status = dto.Visible ? "Active" : "Hidden";
        profile.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { profile.Status });
    }

    [Authorize]
    [HttpDelete("profiles/mine")]
    public async Task<IActionResult> DeleteMyProfile()
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        var profile = await db.MatrimonyProfiles.SingleOrDefaultAsync(x => x.FirebaseUid == Uid);
        if (profile == null) return NotFound();
        var interests = await db.MatrimonyInterests.Where(x => x.SenderFirebaseUid == Uid || x.ReceiverProfileId == profile.Id).ToListAsync();
        db.MatrimonyInterests.RemoveRange(interests);
        db.MatrimonyProfiles.Remove(profile);
        await db.SaveChangesAsync();
        return Ok(new { message = "Your matrimonial profile and interests have been deleted. Payment records are retained for accounting." });
    }

    [Authorize]
    [HttpPut("profiles/mine")]
    public async Task<IActionResult> SaveProfile(MatrimonyProfileDto dto)
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        if (!dto.ConsentAccepted) return BadRequest("Please confirm that you are 18 or older and agree to the Matrimony privacy terms.");
        if (dto.DateOfBirth.Date > DateTime.UtcNow.Date || Age(dto.DateOfBirth) < 18)
            return BadRequest("Saha-yak Matrimony is only for adults aged 18 and above.");
        if (Age(dto.DateOfBirth) > 100) return BadRequest("Please enter a valid date of birth.");
        if (!new[] { "Woman", "Man", "Other" }.Contains(dto.Gender)) return BadRequest("Select a valid gender.");
        if (dto.PreferredAgeMin < 18 || dto.PreferredAgeMax > 100 || dto.PreferredAgeMin > dto.PreferredAgeMax)
            return BadRequest("Enter a valid partner age range.");
        if (!string.IsNullOrWhiteSpace(dto.PhotoUrl) && !ValidR2Url(dto.PhotoUrl, "matrimony-profiles"))
            return BadRequest("Upload the profile photo using the Saha-yak photo uploader.");
        dto.Languages ??= new List<string>();
        if (dto.Languages.Count > 12 || dto.Languages.Any(x => x == null || x.Length > 40)) return BadRequest("Please limit languages to 12 entries.");

        var profile = await db.MatrimonyProfiles.SingleOrDefaultAsync(x => x.FirebaseUid == Uid);
        if (profile == null) { profile = new MatrimonyProfile { FirebaseUid = Uid }; db.MatrimonyProfiles.Add(profile); }
        profile.DisplayName = dto.DisplayName.Trim();
        profile.Phone = User.FindFirst("phone_number")?.Value ?? User.FindFirst(ClaimTypes.MobilePhone)?.Value ?? profile.Phone;
        if (string.IsNullOrWhiteSpace(profile.Phone)) return BadRequest("A Firebase-verified mobile number is required for Matrimony.");
        profile.Gender = dto.Gender;
        profile.DateOfBirth = DateTime.SpecifyKind(dto.DateOfBirth.Date, DateTimeKind.Utc);
        profile.HeightCm = dto.HeightCm;
        profile.Education = dto.Education?.Trim() ?? "";
        profile.Profession = dto.Profession?.Trim() ?? "";
        profile.City = dto.City?.Trim() ?? "";
        profile.State = dto.State?.Trim() ?? "";
        profile.NativePlace = dto.NativePlace?.Trim() ?? "";
        profile.LanguagesJson = System.Text.Json.JsonSerializer.Serialize(dto.Languages.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()).Distinct());
        profile.About = dto.About?.Trim() ?? "";
        profile.PhotoUrl = dto.PhotoUrl?.Trim() ?? "";
        profile.PreferredAgeMin = dto.PreferredAgeMin;
        profile.PreferredAgeMax = dto.PreferredAgeMax;
        profile.PreferredCity = dto.PreferredCity?.Trim() ?? "";
        profile.PreferredEducation = dto.PreferredEducation?.Trim() ?? "";
        profile.ConsentAccepted = true;
        profile.VerificationStatus = "Pending";
        profile.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { profile.Id, profile.VerificationStatus, profile.Status, message = "Your profile has been submitted for admin review." });
    }

    [Authorize]
    [HttpPost("interests/{profileId:int}")]
    public async Task<IActionResult> SendInterest(int profileId)
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        var mine = await db.MatrimonyProfiles.SingleOrDefaultAsync(x => x.FirebaseUid == Uid && x.VerificationStatus == "Verified" && x.Status == "Active");
        if (mine == null) return BadRequest("Your matrimonial profile must be approved before sending interests.");
        var target = await db.MatrimonyProfiles.SingleOrDefaultAsync(x => x.Id == profileId && x.VerificationStatus == "Verified" && x.Status == "Active" && x.ConsentAccepted);
        if (target == null) return NotFound("This profile is not currently available.");
        if (target.FirebaseUid == Uid) return BadRequest("You cannot send an interest to your own profile.");
        var existing = await db.MatrimonyInterests.SingleOrDefaultAsync(x => x.SenderFirebaseUid == Uid && x.ReceiverProfileId == profileId);
        if (existing != null && existing.Status != "Declined") return Conflict("You have already sent an interest to this profile.");
        var activePlan = await db.MatrimonySubscriptions.Where(x => x.FirebaseUid == Uid && x.Status == "Approved" && x.ExpiresAt > DateTime.UtcNow)
            .OrderByDescending(x => x.ExpiresAt).FirstOrDefaultAsync();
        var count = await db.MatrimonyInterests.CountAsync(x => x.SenderFirebaseUid == Uid && x.CreatedAt >= DateTime.UtcNow.AddMonths(-3));
        var limit = activePlan?.Plan == "Basic" ? 20 : activePlan?.Plan is "Premium" or "Elite" ? int.MaxValue : 3;
        if (count >= limit) return StatusCode(402, new { message = activePlan == null ? "Your free plan includes 3 interests. Upgrade to send more." : "You have reached the interest limit for your plan." });
        if (existing == null) { existing = new MatrimonyInterest { SenderFirebaseUid = Uid, ReceiverProfileId = profileId }; db.MatrimonyInterests.Add(existing); }
        else { existing.Status = "Pending"; existing.CreatedAt = DateTime.UtcNow; existing.UpdatedAt = DateTime.UtcNow; }
        await db.SaveChangesAsync();
        return Ok(new { existing.Id, existing.Status, existing.CreatedAt });
    }

    [Authorize]
    [HttpGet("interests/mine")]
    public async Task<IActionResult> MyInterests()
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        var myProfile = await db.MatrimonyProfiles.AsNoTracking().SingleOrDefaultAsync(x => x.FirebaseUid == Uid);
        var sentData = await (from i in db.MatrimonyInterests.AsNoTracking()
                          join p in db.MatrimonyProfiles.AsNoTracking() on i.ReceiverProfileId equals p.Id
                          where i.SenderFirebaseUid == Uid
                          orderby i.CreatedAt descending
                          select new { i.Id, i.Status, ProfileId = p.Id, p.DisplayName, p.DateOfBirth, p.City, p.PhotoUrl, OtherUid = p.FirebaseUid }).ToListAsync();
        var sent = sentData.Select(x => new MatrimonyInterestRow(x.Id, x.Status, "Sent", x.ProfileId, x.DisplayName, Age(x.DateOfBirth), x.City, x.PhotoUrl, x.OtherUid)).ToList();
        var receivedData = myProfile == null ? new List<MatrimonyInterestRaw>() : await (from i in db.MatrimonyInterests.AsNoTracking()
                          join p in db.MatrimonyProfiles.AsNoTracking() on i.SenderFirebaseUid equals p.FirebaseUid
                          where i.ReceiverProfileId == myProfile.Id
                          orderby i.CreatedAt descending
                          select new MatrimonyInterestRaw { Id = i.Id, Status = i.Status, ProfileId = p.Id, DisplayName = p.DisplayName, DateOfBirth = p.DateOfBirth, City = p.City, PhotoUrl = p.PhotoUrl, OtherUid = p.FirebaseUid }).ToListAsync();
        var received = receivedData.Select(x => new MatrimonyInterestRow(x.Id, x.Status, "Received", x.ProfileId, x.DisplayName, Age(x.DateOfBirth), x.City, x.PhotoUrl, x.OtherUid)).ToList();
        var acceptedUids = sent.Concat(received).Where(x => x.Status == "Accepted").Select(x => x.OtherUid).Distinct().ToList();
        var phones = await db.MatrimonyProfiles.AsNoTracking().Where(x => acceptedUids.Contains(x.FirebaseUid))
            .ToDictionaryAsync(x => x.FirebaseUid, x => x.Phone);
        return Ok(sent.Concat(received).Select(x => new {
            x.Id, x.Status, x.Direction, x.ProfileId, x.DisplayName, x.Age, x.City, x.PhotoUrl,
            ContactPhone = x.Status == "Accepted" ? phones.GetValueOrDefault(x.OtherUid) : null
        }).OrderByDescending(x => x.Id));
    }

    [Authorize]
    [HttpPut("interests/{id:int}")]
    public async Task<IActionResult> UpdateInterest(int id, MatrimonyInterestActionDto dto)
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        var profile = await db.MatrimonyProfiles.SingleOrDefaultAsync(x => x.FirebaseUid == Uid);
        if (profile == null) return NotFound("Create your matrimonial profile first.");
        var interest = await db.MatrimonyInterests.SingleOrDefaultAsync(x => x.Id == id && x.ReceiverProfileId == profile.Id);
        if (interest == null) return NotFound();
        if (interest.Status != "Pending") return Conflict("This interest has already been responded to.");
        if (dto.Status is not ("Accepted" or "Declined")) return BadRequest("Choose accept or decline.");
        interest.Status = dto.Status;
        interest.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { interest.Id, interest.Status });
    }

    [Authorize]
    [HttpPost("subscriptions")]
    public async Task<IActionResult> SubmitSubscription(MatrimonySubscriptionDto dto)
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        var plan = Plan(dto.Plan);
        if (plan == null) return BadRequest("Select a valid paid membership plan.");
        if (await db.MatrimonyProfiles.AnyAsync(x => x.FirebaseUid == Uid) == false)
            return BadRequest("Create your matrimonial profile before purchasing membership.");
        if (string.IsNullOrWhiteSpace(configuration["MATRIMONY_PAYMENT_UPI_ID"] ?? configuration["PROPERTY_PAYMENT_UPI_ID"]))
            return StatusCode(503, "Matrimony payment details are not configured yet. Please contact Saha-yak support.");
        if (string.IsNullOrWhiteSpace(dto.UpiTransactionReference) || dto.UpiTransactionReference.Length > 100 ||
            !ValidR2Url(dto.PaymentScreenshotUrl, "matrimony-payment-proofs"))
            return BadRequest("Enter the UPI transaction reference and upload your payment screenshot.");
        var transactionReference = dto.UpiTransactionReference.Trim();
        if (await db.MatrimonySubscriptions.AnyAsync(x => x.UpiTransactionReference == transactionReference))
            return Conflict("This UPI transaction reference has already been submitted.");
        if (await db.MatrimonySubscriptions.AnyAsync(x => x.FirebaseUid == Uid && x.Status == "Approved" && x.ExpiresAt > DateTime.UtcNow))
            return Conflict("You already have an active membership.");
        var pending = await db.MatrimonySubscriptions.AnyAsync(x => x.FirebaseUid == Uid && x.Status == "Pending");
        if (pending) return Conflict("You already have a membership payment awaiting review.");
        var item = new MatrimonySubscription {
            FirebaseUid = Uid, Plan = dto.Plan, Amount = plan.Value.Amount, DurationMonths = plan.Value.Months,
            UpiTransactionReference = transactionReference, PaymentScreenshotUrl = dto.PaymentScreenshotUrl,
            Status = "Pending", CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow
        };
        db.MatrimonySubscriptions.Add(item);
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.Plan, item.Amount, item.Status, item.CreatedAt });
    }

    [Authorize]
    [HttpGet("subscriptions/mine")]
    public async Task<IActionResult> MySubscriptions()
    {
        if (string.IsNullOrWhiteSpace(Uid)) return Unauthorized();
        var rows = await db.MatrimonySubscriptions.AsNoTracking().Where(x => x.FirebaseUid == Uid)
            .OrderByDescending(x => x.CreatedAt).Select(x => new { x.Id, x.Plan, x.Amount, x.Status, x.ExpiresAt, x.AdminNote, x.CreatedAt }).ToListAsync();
        return Ok(rows);
    }

    [Authorize]
    [HttpGet("admin/profiles")]
    public async Task<IActionResult> AdminProfiles()
    {
        if (!IsAdmin) return Forbid();
        var rows = await db.MatrimonyProfiles.AsNoTracking().OrderByDescending(x => x.CreatedAt).Take(500).ToListAsync();
        return Ok(rows.Select(x => new { x.Id, x.FirebaseUid, x.DisplayName, Age = Age(x.DateOfBirth), x.Gender, x.City, x.State, x.Education, x.Profession, x.PhotoUrl, x.VerificationStatus, x.Status, Phone = x.Phone, x.CreatedAt }));
    }

    [Authorize]
    [HttpPut("admin/profiles/{id:int}")]
    public async Task<IActionResult> ModerateProfile(int id, MatrimonyProfileModerationDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (dto.VerificationStatus is not ("Verified" or "Rejected" or "Pending") || dto.Status is not ("Active" or "Suspended" or "Hidden"))
            return BadRequest("Unsupported profile moderation status.");
        var profile = await db.MatrimonyProfiles.SingleOrDefaultAsync(x => x.Id == id);
        if (profile == null) return NotFound();
        profile.VerificationStatus = dto.VerificationStatus;
        profile.Status = dto.Status;
        profile.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { profile.Id, profile.VerificationStatus, profile.Status });
    }

    [Authorize]
    [HttpGet("admin/subscriptions")]
    public async Task<IActionResult> AdminSubscriptions()
    {
        if (!IsAdmin) return Forbid();
        var rows = await (from s in db.MatrimonySubscriptions.AsNoTracking()
                          join p in db.MatrimonyProfiles.AsNoTracking() on s.FirebaseUid equals p.FirebaseUid
                          orderby s.CreatedAt descending
                          select new { s.Id, s.FirebaseUid, p.DisplayName, p.Phone, s.Plan, s.Amount, s.UpiTransactionReference, s.PaymentScreenshotUrl, s.Status, s.AdminNote, s.ExpiresAt, s.CreatedAt }).Take(500).ToListAsync();
        return Ok(rows);
    }

    [Authorize]
    [HttpPut("admin/subscriptions/{id:int}")]
    public async Task<IActionResult> ReviewSubscription(int id, MatrimonySubscriptionReviewDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (dto.Status is not ("Approved" or "Rejected")) return BadRequest("Choose approve or reject.");
        var item = await db.MatrimonySubscriptions.SingleOrDefaultAsync(x => x.Id == id);
        if (item == null) return NotFound();
        if (item.Status != "Pending") return Conflict("This payment has already been reviewed.");
        item.Status = dto.Status;
        item.AdminNote = dto.AdminNote?.Trim() ?? "";
        item.ReviewedByFirebaseUid = Uid ?? "";
        item.ExpiresAt = dto.Status == "Approved" ? DateTime.UtcNow.AddMonths(item.DurationMonths) : null;
        item.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.Status, item.ExpiresAt, item.AdminNote });
    }
}

public class MatrimonyProfileDto
{
    [Required, MaxLength(120)] public string DisplayName { get; set; } = "";
    [Required, MaxLength(20)] public string Gender { get; set; } = "";
    public DateTime DateOfBirth { get; set; }
    [Range(120, 230)] public int? HeightCm { get; set; }
    [MaxLength(160)] public string Education { get; set; } = "";
    [MaxLength(160)] public string Profession { get; set; } = "";
    [Required, MaxLength(100)] public string City { get; set; } = "";
    [MaxLength(100)] public string State { get; set; } = "Karnataka";
    [MaxLength(160)] public string NativePlace { get; set; } = "";
    public List<string> Languages { get; set; } = new();
    [MaxLength(1600)] public string About { get; set; } = "";
    [MaxLength(1000)] public string? PhotoUrl { get; set; }
    [Range(18, 100)] public int PreferredAgeMin { get; set; } = 21;
    [Range(18, 100)] public int PreferredAgeMax { get; set; } = 35;
    [MaxLength(100)] public string? PreferredCity { get; set; }
    [MaxLength(160)] public string? PreferredEducation { get; set; }
    public bool ConsentAccepted { get; set; }
}
public class MatrimonyInterestActionDto { [Required] public string Status { get; set; } = ""; }
public class MatrimonySubscriptionDto
{
    [Required] public string Plan { get; set; } = "";
    [Required, MaxLength(100)] public string UpiTransactionReference { get; set; } = "";
    [Required, MaxLength(1000)] public string PaymentScreenshotUrl { get; set; } = "";
}
public class MatrimonyProfileModerationDto
{
    [Required] public string VerificationStatus { get; set; } = "Pending";
    [Required] public string Status { get; set; } = "Active";
}
public class MatrimonySubscriptionReviewDto
{
    [Required] public string Status { get; set; } = "";
    [MaxLength(500)] public string? AdminNote { get; set; }
}

public record MatrimonyInterestRow(int Id, string Status, string Direction, int ProfileId, string DisplayName, int Age, string City, string PhotoUrl, string OtherUid);
public class MatrimonyInterestRaw
{
    public int Id { get; set; }
    public string Status { get; set; } = "";
    public int ProfileId { get; set; }
    public string DisplayName { get; set; } = "";
    public DateTime DateOfBirth { get; set; }
    public string City { get; set; } = "";
    public string PhotoUrl { get; set; } = "";
    public string OtherUid { get; set; } = "";
}

public class MatrimonyVisibilityDto { public bool Visible { get; set; } }
