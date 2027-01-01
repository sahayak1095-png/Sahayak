using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Models;
using Sahayak.Backend.Services;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/marketplace")]
public class MarketplaceController(SahayakContext db, IAdminNotifier adminNotifier, IConfiguration configuration) : ControllerBase
{
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    private bool IsAdmin => User.HasClaim("admin", "true");

    private bool IsValidPropertyPaymentProofUrl(string? value)
    {
        var publicBaseUrl = configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        return !string.IsNullOrWhiteSpace(publicBaseUrl) &&
            Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
            uri.Scheme == Uri.UriSchemeHttps &&
            value!.StartsWith(publicBaseUrl + "/property-payment-proofs/", StringComparison.OrdinalIgnoreCase);
    }


    private async Task ClaimPropertyMediaAsync(string firebaseUid, string? imagesJson, string? videosJson, string? aiImagesJson)
    {
        var urls = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var json in new[] { imagesJson, videosJson, aiImagesJson })
        {
            if (string.IsNullOrWhiteSpace(json)) continue;
            try
            {
                using var document = System.Text.Json.JsonDocument.Parse(json);
                CollectUrls(document.RootElement, urls);
            }
            catch (System.Text.Json.JsonException) { }
        }
        if (urls.Count == 0) return;
        var uploads = await db.PropertyMediaUploads.Where(x => x.FirebaseUid == firebaseUid && x.ClaimedAt == null && urls.Contains(x.PublicUrl)).ToListAsync();
        foreach (var upload in uploads) upload.ClaimedAt = DateTime.UtcNow;
    }

    private static void CollectUrls(System.Text.Json.JsonElement element, HashSet<string> urls)
    {
        if (element.ValueKind == System.Text.Json.JsonValueKind.String)
        {
            var value = element.GetString();
            if (Uri.TryCreate(value, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps) urls.Add(value!);
        }
        else if (element.ValueKind == System.Text.Json.JsonValueKind.Array)
            foreach (var child in element.EnumerateArray()) CollectUrls(child, urls);
        else if (element.ValueKind == System.Text.Json.JsonValueKind.Object)
            foreach (var property in element.EnumerateObject()) CollectUrls(property.Value, urls);
    }

    private void AddAdminActivity(string action, string entityType, string entityId, string summary)
    {
        var actor = FirebaseUid;
        if (string.IsNullOrWhiteSpace(actor)) return;
        db.AdminActivityLogs.Add(new AdminActivityLog
        {
            ActorFirebaseUid = actor,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            Summary = summary,
            CreatedAt = DateTime.UtcNow
        });
    }

    [HttpGet("categories")]
    public async Task<IActionResult> Categories() =>
        Ok(await db.ServiceCategories.AsNoTracking().OrderBy(x => x.Id)
            .Select(x => new { x.Id, x.Name, x.Icon }).ToListAsync());

    [Authorize]
    [HttpGet("users/me")]
    public async Task<IActionResult> MyProfile()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var user = await db.MarketplaceUsers.AsNoTracking().Include(x => x.Roles)
            .SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (user == null) return NotFound();
        return Ok(new { user.Id, user.FirebaseUid, user.Phone, user.DisplayName, user.PreferredLanguage, Roles = user.Roles.Select(x => x.Role == "Agent" ? "Seller" : x.Role).Distinct().ToList(), SavedAddress = string.IsNullOrWhiteSpace(user.SavedAddressJson) ? null : System.Text.Json.JsonSerializer.Deserialize<SavedAddressDto>(user.SavedAddressJson) });
    }

    [Authorize]
    [HttpPost("users")]
    public async Task<IActionResult> UpsertUser(UpsertMarketplaceUserDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var user = await db.MarketplaceUsers.Include(x => x.Roles).SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        var isNewCustomer = user == null;
        if (user == null) { user = new MarketplaceUser { FirebaseUid = uid }; db.MarketplaceUsers.Add(user); }
        var verifiedPhone = User.FindFirst("phone_number")?.Value ?? User.FindFirst(ClaimTypes.MobilePhone)?.Value;
        if (string.IsNullOrWhiteSpace(verifiedPhone) ||
            !string.Equals(verifiedPhone, dto.Phone, StringComparison.Ordinal))
            return BadRequest("The profile phone number must match the Firebase-verified phone number.");
        user.Phone = verifiedPhone;
        user.DisplayName = dto.DisplayName;
        user.PreferredLanguage = dto.PreferredLanguage == "kn" ? "kn" : "en";
        user.UpdatedAt = DateTime.UtcNow;
        var allowed = new[] { "Customer", "Provider", "Buyer", "Seller", "Agent" };
        foreach (var requestedRole in dto.Roles.Distinct(StringComparer.OrdinalIgnoreCase))
        {
            var role = requestedRole.Equals("Agent", StringComparison.OrdinalIgnoreCase) ? "Seller" : requestedRole;
            if (allowed.Contains(requestedRole, StringComparer.OrdinalIgnoreCase) && !user.Roles.Any(x => x.Role.Equals(role, StringComparison.OrdinalIgnoreCase)))
                user.Roles.Add(new MarketplaceUserRole { Role = role });
        }
        // Normalize legacy agent accounts into the single Seller role.
        foreach (var legacyAgentRole in user.Roles.Where(x => x.Role == "Agent").ToList())
        {
            if (user.Roles.Any(x => x.Role == "Seller")) db.MarketplaceUserRoles.Remove(legacyAgentRole);
            else legacyAgentRole.Role = "Seller";
        }
        if (user.Roles.Any(x => x.Role == "Provider") && !await db.ServiceProviderProfiles.AnyAsync(x => x.FirebaseUid == uid))
            db.ServiceProviderProfiles.Add(new ServiceProviderProfile { FirebaseUid = uid, DisplayName = user.DisplayName, PrimaryCategory = "Unassigned" });
        await db.SaveChangesAsync();
        if (isNewCustomer)
        {
            db.AdminNotifications.Add(new AdminNotification { Title = "New customer registration", Message = $"{user.DisplayName} registered on Saha-yak with mobile {user.Phone}.", Type = "UserRegistration", RelatedEntityId = user.Id, ReferenceId = user.Phone, CreatedAt = DateTime.UtcNow });
            await db.SaveChangesAsync();
            await adminNotifier.SendAsync("New customer registration", $"{user.DisplayName} registered on Saha-yak with mobile {user.Phone}.", user.Phone);
        }
        return Ok(new { user.Id, user.FirebaseUid, user.Phone, user.DisplayName, Roles = user.Roles.Select(x => x.Role == "Agent" ? "Seller" : x.Role).Distinct() });
    }


    [Authorize]
    [HttpPut("users/me/address")]
    public async Task<IActionResult> SaveMyAddress(SavedAddressDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        if (string.IsNullOrWhiteSpace(dto.FormattedAddress) || string.IsNullOrWhiteSpace(dto.City))
            return BadRequest("A full address and city are required.");
        if (dto.FormattedAddress.Length > 1000 || dto.City.Length > 120 || (dto.Postcode?.Length ?? 0) > 20)
            return BadRequest("Address fields exceed the allowed length.");
        var user = await db.MarketplaceUsers.SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (user == null) return NotFound("Create your Saha-yak profile before saving an address.");
        user.SavedAddressJson = System.Text.Json.JsonSerializer.Serialize(dto);
        user.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { savedAddress = dto, user.UpdatedAt });
    }

    [Authorize]
    [HttpPost("providers")]
    public async Task<IActionResult> UpsertProvider(UpsertProviderDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var hasProviderRole = await db.MarketplaceUserRoles.AnyAsync(x => x.User.FirebaseUid == uid && x.Role == "Provider");
        if (!hasProviderRole) return Forbid();
        var p = await db.ServiceProviderProfiles.SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (p == null) { p = new ServiceProviderProfile { FirebaseUid = uid }; db.ServiceProviderProfiles.Add(p); }
        if (p.Status == "Suspended") return Forbid();
        p.DisplayName = dto.DisplayName;
        p.PrimaryCategory = dto.PrimaryCategory;
        p.ServiceAreasJson = System.Text.Json.JsonSerializer.Serialize(dto.ServiceAreas);
        p.Bio = dto.Bio ?? "";
        p.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { p.Id, p.VerificationStatus, p.Status });
    }

    [Authorize]
    [HttpPost("providers/apply")]
    public async Task<IActionResult> ApplyAsProvider(ApplyServiceProviderDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var verifiedPhone = User.FindFirst("phone_number")?.Value ?? User.FindFirst(ClaimTypes.MobilePhone)?.Value;
        if (string.IsNullOrWhiteSpace(verifiedPhone)) return BadRequest("A Firebase-verified mobile number is required.");
        var name = dto.DisplayName?.Trim() ?? "";
        var areas = (dto.ServiceAreas ?? new List<string>()).Select(x => x.Trim()).Where(x => x.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        var services = (dto.Services ?? new List<string>()).Select(x => x.Trim()).Where(x => x.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        if (name.Length is < 2 or > 120) return BadRequest("Enter your name (2 to 120 characters).");
        if (areas.Count == 0 || areas.Any(x => x.Length > 100)) return BadRequest("Enter at least one valid service area.");
        if (services.Count == 0 || services.Count > 30 || services.Any(x => x.Length > 100)) return BadRequest("Select or enter at least one service you provide.");
        var user = await db.MarketplaceUsers.Include(x => x.Roles).SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (user == null)
        {
            user = new MarketplaceUser { FirebaseUid = uid, Phone = verifiedPhone, DisplayName = name };
            db.MarketplaceUsers.Add(user);
        }
        else
        {
            user.Phone = verifiedPhone;
            user.DisplayName = name;
            user.UpdatedAt = DateTime.UtcNow;
        }
        if (!user.Roles.Any(x => x.Role == "Provider"))
            user.Roles.Add(new MarketplaceUserRole { Role = "Provider" });
        var profile = await db.ServiceProviderProfiles.SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (profile == null)
        {
            profile = new ServiceProviderProfile { FirebaseUid = uid };
            db.ServiceProviderProfiles.Add(profile);
        }
        if (profile.VerificationStatus == "Verified" && profile.Status == "Active")
            return Conflict("Your service provider profile is already approved and active. Contact Saha-yak support if you need to update it.");
        profile.DisplayName = name;
        profile.PrimaryCategory = services[0];
        profile.ServiceAreasJson = System.Text.Json.JsonSerializer.Serialize(areas);
        profile.Bio = string.Join(", ", services);
        profile.VerificationStatus = "Pending";
        profile.Status = "Active";
        profile.IsAvailable = false;
        profile.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        db.AdminNotifications.Add(new AdminNotification { Title = "New service provider application", Message = $"{name} applied as a service provider. Services: {string.Join(", ", services)}. Areas: {string.Join(", ", areas)}.", Type = "ProviderRegistration", RelatedEntityId = profile.Id, ReferenceId = verifiedPhone, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await adminNotifier.SendAsync("New service provider application", $"{name} applied as a service provider. Review the application in Admin → Service providers.", verifiedPhone);
        return Ok(new { profile.Id, profile.VerificationStatus, profile.Status, message = "Application submitted and pending admin approval." });
    }

    // Admin-only seller and provider management. The admin custom claim is issued by trusted Firebase administration.
    [Authorize]
    [HttpGet("admin/sellers")]
    public async Task<IActionResult> AdminSellers([FromQuery] string? status, [FromQuery] string? search)
    {
        if (!IsAdmin) return Forbid();
        var q = db.MarketplaceUsers.AsNoTracking().Include(u => u.Roles).Where(u => u.Roles.Any(r => r.Role == "Seller" || r.Role == "Agent"));
        if (!string.IsNullOrWhiteSpace(status) && status != "All")
            q = q.Where(u => u.SellerVerificationStatus == status || u.SellerStatus == status);
        if (!string.IsNullOrWhiteSpace(search))
            q = q.Where(u => u.DisplayName.ToLower().Contains(search.ToLower()) || u.Phone.Contains(search));
        var users = await q.OrderByDescending(u => u.CreatedAt).Take(200).ToListAsync();
        var uids = users.Select(u => u.FirebaseUid).ToList();
        var counts = await db.PropertyListings.AsNoTracking().Where(p => uids.Contains(p.OwnerFirebaseUid))
            .GroupBy(p => p.OwnerFirebaseUid).Select(g => new { Uid = g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Uid, x => x.Count);
        return Ok(users.Select(u => new { u.Id, u.FirebaseUid, u.DisplayName, u.Phone, Roles = u.Roles.Select(r => r.Role == "Agent" ? "Seller" : r.Role).Distinct(), VerificationStatus = u.SellerVerificationStatus, Status = u.SellerStatus, ListingCount = counts.GetValueOrDefault(u.FirebaseUid), u.CreatedAt, u.UpdatedAt }));
    }

    [Authorize]
    [HttpPut("admin/sellers/{uid}/moderation")]
    public async Task<IActionResult> ModerateSeller(string uid, ModerateMarketplaceAccountDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!ValidModeration(dto)) return BadRequest("Unsupported verification or account status.");
        var user = await db.MarketplaceUsers.Include(u => u.Roles)
            .SingleOrDefaultAsync(u => u.FirebaseUid == uid && u.Roles.Any(r => r.Role == "Seller" || r.Role == "Agent"));
        if (user == null) return NotFound();
        user.SellerVerificationStatus = dto.VerificationStatus;
        user.SellerStatus = dto.Status;
        user.UpdatedAt = DateTime.UtcNow;
        AddAdminActivity("Moderated seller", "MarketplaceUser", uid, $"Seller {user.DisplayName}: verification {dto.VerificationStatus}, account {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { user.FirebaseUid, user.SellerVerificationStatus, user.SellerStatus, user.UpdatedAt });
    }

    [Authorize]
    [HttpGet("admin/providers")]
    public async Task<IActionResult> AdminProviders([FromQuery] string? status, [FromQuery] string? search, [FromQuery] string? category)
    {
        if (!IsAdmin) return Forbid();
        var q = from p in db.ServiceProviderProfiles.AsNoTracking()
                join u in db.MarketplaceUsers.AsNoTracking() on p.FirebaseUid equals u.FirebaseUid
                where u.Roles.Any(r => r.Role == "Provider")
                select new { Profile = p, User = u };
        if (!string.IsNullOrWhiteSpace(status) && status != "All")
            q = q.Where(x => x.Profile.VerificationStatus == status || x.Profile.Status == status);
        if (!string.IsNullOrWhiteSpace(category) && category != "All")
            q = q.Where(x => x.Profile.PrimaryCategory == category);
        if (!string.IsNullOrWhiteSpace(search))
            q = q.Where(x => x.Profile.DisplayName.ToLower().Contains(search.ToLower()) ||
                x.User.Phone.Contains(search) || x.Profile.PrimaryCategory.ToLower().Contains(search.ToLower()));
        var items = await q.OrderByDescending(x => x.Profile.CreatedAt).Take(200)
            .Select(x => new { x.Profile.Id, x.Profile.FirebaseUid, x.Profile.DisplayName, x.User.Phone, x.Profile.PrimaryCategory, x.Profile.ServiceAreasJson, x.Profile.Bio, VerificationStatus = x.Profile.VerificationStatus, Status = x.Profile.Status, IsAvailable = x.Profile.IsAvailable, x.Profile.CreatedAt, x.Profile.UpdatedAt })
            .ToListAsync();
        return Ok(items);
    }

    [Authorize]
    [HttpPut("admin/providers/{uid}/moderation")]
    public async Task<IActionResult> ModerateProvider(string uid, ModerateMarketplaceAccountDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (!ValidModeration(dto)) return BadRequest("Unsupported verification or account status.");
        var profile = await db.ServiceProviderProfiles.SingleOrDefaultAsync(p =>
            p.FirebaseUid == uid && db.MarketplaceUserRoles.Any(r => r.User.FirebaseUid == uid && r.Role == "Provider"));
        if (profile == null) return NotFound();
        profile.VerificationStatus = dto.VerificationStatus;
        profile.Status = dto.Status;
        profile.IsAvailable = dto.VerificationStatus == "Verified" && dto.Status == "Active";
        profile.UpdatedAt = DateTime.UtcNow;
        AddAdminActivity("Moderated provider", "ServiceProviderProfile", uid, $"Provider {profile.DisplayName}: verification {dto.VerificationStatus}, account {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { profile.FirebaseUid, profile.VerificationStatus, profile.Status, profile.UpdatedAt });
    }

    private static bool ValidModeration(ModerateMarketplaceAccountDto dto) =>
        new[] { "Pending", "Verified", "Rejected" }.Contains(dto.VerificationStatus) &&
        new[] { "Active", "Suspended" }.Contains(dto.Status);


    [Authorize]
    [HttpGet("properties/favorites")]
    public async Task<IActionResult> GetMyPropertyFavorites()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var ids = await db.PropertyFavorites.AsNoTracking()
            .Where(x => x.FirebaseUid == uid && x.PropertyListing.Status == "Published")
            .OrderByDescending(x => x.CreatedAt).Select(x => x.PropertyListingId).ToListAsync();
        return Ok(ids);
    }

    [Authorize]
    [HttpPut("properties/{id:int}/favorite")]
    public async Task<IActionResult> SetPropertyFavorite(int id, [FromBody] PropertyFavoriteDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        if (!await db.PropertyListings.AnyAsync(x => x.Id == id && x.Status == "Published")) return NotFound();
        var favorite = await db.PropertyFavorites.SingleOrDefaultAsync(x => x.FirebaseUid == uid && x.PropertyListingId == id);
        if (dto.IsFavorite && favorite == null)
            db.PropertyFavorites.Add(new PropertyFavorite { FirebaseUid = uid, PropertyListingId = id, CreatedAt = DateTime.UtcNow });
        else if (!dto.IsFavorite && favorite != null)
            db.PropertyFavorites.Remove(favorite);
        await db.SaveChangesAsync();
        return Ok(new { propertyListingId = id, isFavorite = dto.IsFavorite });
    }

    [HttpGet("properties")]
    public async Task<IActionResult> Properties([FromQuery] string? city, [FromQuery] string? type,
        [FromQuery] string? listingType, [FromQuery] decimal? minPrice, [FromQuery] decimal? maxPrice)
    {
        var q = db.PropertyListings.AsNoTracking().Where(x => x.Status == "Published");
        if (!string.IsNullOrWhiteSpace(city) && city != "All locations") q = q.Where(x => x.City.ToLower().Contains(city.ToLower()));
        if (!string.IsNullOrWhiteSpace(type) && type != "All properties") q = q.Where(x => x.PropertyType == type);
        if (!string.IsNullOrWhiteSpace(listingType)) q = q.Where(x => x.ListingType == listingType);
        // Price filters are applied only after the buyer has unlocked the listing.
        var rows = await q.OrderByDescending(x => x.CreatedAt).Take(100)
            .Select(x => new { x.Id, x.ReferenceId, x.Title, x.PropertyType, x.ListingType, x.RentPeriod, x.ListedByType, x.Description, x.Price, x.LandArea, x.LandAreaUnit, x.City, x.Locality, x.Address, x.PinCode, x.ContactPhone, x.ImagesJson, x.VideosJson, x.AiVisualizationImagesJson, Status = x.Status, x.CreatedAt })
            .ToListAsync();
        var uid = FirebaseUid;
        var paymentStatuses = new Dictionary<int, string>();
        if (!string.IsNullOrWhiteSpace(uid))
        {
            var paymentRows = await db.PropertyPayments.AsNoTracking()
                .Where(x => x.CustomerFirebaseUid == uid && x.Purpose == "Unlock")
                .OrderByDescending(x => x.UpdatedAt)
                .Select(x => new { x.PropertyListingId, x.Status, x.UpdatedAt })
                .ToListAsync();
            paymentStatuses = paymentRows
                .GroupBy(x => x.PropertyListingId)
                .ToDictionary(g => g.Key, g => g.OrderByDescending(x => x.UpdatedAt).First().Status);
        }
        return Ok(rows.Select(x =>
        {
            var status = paymentStatuses.GetValueOrDefault(x.Id);
            // Admins may inspect the original listing media; customers unlock only after payment approval.
            var unlocked = IsAdmin || status == "Approved";
            return new {
                x.Id, x.ReferenceId, x.Title, x.PropertyType, x.ListingType, x.RentPeriod, x.ListedByType, x.City, x.Locality, Status = x.Status, x.CreatedAt,
                IsUnlocked = unlocked, UnlockStatus = status ?? "Not Started",
                Description = unlocked ? x.Description : null,
                Price = unlocked ? x.Price : (decimal?)null,
                // Area is a public listing fact; only the exact price and sensitive details stay locked.
                LandArea = x.LandArea,
                LandAreaUnit = x.LandAreaUnit,
                Address = unlocked ? x.Address : null,
                PinCode = unlocked ? x.PinCode : null,
                ContactPhone = unlocked ? x.ContactPhone : null,
                ImagesJson = unlocked ? x.ImagesJson : "[]",
                VideosJson = unlocked ? x.VideosJson : "[]",
                AiVisualizationImagesJson = x.AiVisualizationImagesJson
            };
        }));
    }

    [Authorize]
    [HttpGet("properties/mine")]
    public async Task<IActionResult> MyProperties()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var listings = await db.PropertyListings.AsNoTracking()
            .Where(x => x.OwnerFirebaseUid == uid)
            .OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync();
        return Ok(listings);
    }

    [Authorize]
    [HttpGet("properties/{id:int}")]
    public async Task<IActionResult> Property(int id)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var unlocked = await db.PropertyPayments.AnyAsync(x => x.PropertyListingId == id && x.CustomerFirebaseUid == uid && x.Purpose == "Unlock" && x.Status == "Approved");
        if (!unlocked) return StatusCode(StatusCodes.Status403Forbidden, new { message = "Unlock this property for ₹49. Admin approval is required before full details are available." });
        var p = await db.PropertyListings.AsNoTracking().Where(x => x.Id == id && x.Status == "Published")
            .Select(x => new { x.Id, x.ReferenceId, x.Title, x.PropertyType, x.ListingType, x.RentPeriod, x.ListedByType, x.Description, x.Price, x.LandArea, x.LandAreaUnit, x.City, x.Locality, x.Address, x.PinCode, x.ContactPhone, x.ImagesJson, x.VideosJson, x.CreatedAt })
            .SingleOrDefaultAsync();
        return p == null ? NotFound() : Ok(p);
    }

    [HttpGet("property-payment-settings")]
    public async Task<IActionResult> PropertyPaymentSettings()
    {
        // Keep property unlock/visit payments aligned with the payment details
        // already managed by admins for resort bookings.
        var settings = await db.ResortPaymentSettings.AsNoTracking()
            .SingleOrDefaultAsync(x => x.Id == 1);

        return Ok(new
        {
            payeeName = settings?.PayeeName ?? "Saha-yak",
            upiId = settings?.UpiId ?? "",
            qrImageUrl = settings?.QrImageUrl ?? "",
            unlockAmount = 49,
            visitAmount = 499
        });
    }

    [Authorize]
    [HttpPost("properties/{id:int}/unlock")]
    public async Task<IActionResult> SubmitPropertyUnlock(int id, PropertyUnlockPaymentDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var verifiedPhone = User.FindFirst("phone_number")?.Value;
        var verifiedDigits = new string((verifiedPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        var suppliedDigits = new string((dto.Phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (verifiedDigits.Length < 10 || suppliedDigits.Length < 10 || !verifiedDigits.EndsWith(suppliedDigits[^10..], StringComparison.Ordinal))
            return BadRequest("The contact number must match the Firebase-verified mobile number.");
        if (string.IsNullOrWhiteSpace(dto.UpiTransactionReference) || string.IsNullOrWhiteSpace(dto.PaymentScreenshotUrl))
            return BadRequest("Enter the UPI transaction reference and upload the payment screenshot.");
        if (!IsValidPropertyPaymentProofUrl(dto.PaymentScreenshotUrl))
            return BadRequest("Upload a valid payment screenshot using the Saha-yak payment proof uploader.");
        var listing = await db.PropertyListings.SingleOrDefaultAsync(x => x.Id == id && x.Status == "Published");
        if (listing == null) return NotFound();
        if (!Guid.TryParse(dto.IdempotencyKey, out _)) return BadRequest("A valid submission key is required. Please retry the payment submission.");
        var keyedPayment = await db.PropertyPayments.AsNoTracking().SingleOrDefaultAsync(x => x.IdempotencyKey == dto.IdempotencyKey && x.CustomerFirebaseUid == uid && x.PropertyListingId == id && x.Purpose == "Unlock");
        if (keyedPayment != null) return Ok(new { keyedPayment.Id, keyedPayment.Status, isUnlocked = keyedPayment.Status == "Approved", alreadySubmitted = true });
        var existing = await db.PropertyPayments.FirstOrDefaultAsync(x => x.PropertyListingId == id && x.CustomerFirebaseUid == uid && x.Purpose == "Unlock");
        if (existing?.Status == "Approved") return Ok(new { existing.Id, existing.Status, isUnlocked = true });
        await using var transaction = await db.Database.BeginTransactionAsync();
        if (existing == null)
        {
            existing = new PropertyPayment { PropertyListingId = id, CustomerFirebaseUid = uid, Purpose = "Unlock", Amount = 49, CreatedAt = DateTime.UtcNow };
            db.PropertyPayments.Add(existing);
        }
        existing.IdempotencyKey = dto.IdempotencyKey;
        existing.CustomerName = dto.Name.Trim();
        existing.Phone = verifiedPhone!;
        existing.UpiTransactionReference = dto.UpiTransactionReference.Trim();
        existing.PaymentScreenshotUrl = dto.PaymentScreenshotUrl;
        existing.Amount = 49;
        existing.Status = "Pending";
        existing.AdminNote = null;
        existing.ReviewedByFirebaseUid = null;
        existing.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        db.AdminNotifications.Add(new AdminNotification { Title = "Property unlock payment submitted", Message = $"{existing.CustomerName} submitted ₹49 unlock payment for {listing.Title} ({listing.ReferenceId}).", Type = "PropertyPayment", RelatedEntityId = existing.Id, ReferenceId = listing.ReferenceId, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        try { await adminNotifier.SendAsync("Property unlock payment submitted", $"{existing.CustomerName} submitted ₹49 for {listing.Title}.", listing.ReferenceId); }
        catch (Exception) { /* Payment and admin inbox record are already committed. */ }
        return Ok(new { existing.Id, existing.Status, isUnlocked = false });
    }

    [Authorize]
    [HttpGet("admin/property-payments")]
    public async Task<IActionResult> AdminPropertyPayments([FromQuery] string? purpose)
    {
        if (!IsAdmin) return Forbid();
        var q = db.PropertyPayments.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(purpose) && purpose != "All") q = q.Where(x => x.Purpose == purpose);
        var rows = await q.OrderByDescending(x => x.CreatedAt).Take(500)
            .Select(x => new { x.Id, x.PropertyListingId, PropertyTitle = x.PropertyListing.Title, PropertyReference = x.PropertyListing.ReferenceId,
                x.PropertyVisitId, x.CustomerFirebaseUid, x.CustomerName, x.Phone, x.Purpose, x.Amount, x.UpiTransactionReference,
                x.PaymentScreenshotUrl, x.Status, x.AdminNote, x.CreatedAt, x.UpdatedAt })
            .ToListAsync();
        return Ok(rows);
    }

    [Authorize]
    [HttpPut("admin/property-payments/{id:int}")]
    public async Task<IActionResult> ReviewPropertyPayment(int id, ReviewPropertyPaymentDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (dto.Status != "Approved" && dto.Status != "Rejected") return BadRequest("Payment status must be Approved or Rejected.");
        var payment = await db.PropertyPayments.SingleOrDefaultAsync(x => x.Id == id);
        if (payment == null) return NotFound();
        if (payment.Status == "Approved" && dto.Status != "Approved")
            return Conflict("An approved property payment cannot be reversed. Customer unlock access is permanent.");
        payment.Status = dto.Status;
        payment.AdminNote = string.IsNullOrWhiteSpace(dto.AdminNote) ? null : dto.AdminNote.Trim();
        payment.ReviewedByFirebaseUid = FirebaseUid;
        payment.UpdatedAt = DateTime.UtcNow;
        if (payment.Purpose == "Visit" && payment.PropertyVisitId.HasValue)
        {
            var visit = await db.PropertyVisits.FindAsync(payment.PropertyVisitId.Value);
            if (visit != null) visit.PaymentStatus = dto.Status == "Approved" ? "Payment Approved" : "Payment Rejected";
        }
        AddAdminActivity("Reviewed property payment", "PropertyPayment", id.ToString(), $"{payment.Purpose} payment for property #{payment.PropertyListingId} changed to {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { payment.Id, payment.Status, payment.AdminNote, payment.UpdatedAt });
    }

    [Authorize]
    [HttpPost("properties")]
    public async Task<IActionResult> CreateProperty(CreatePropertyDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var verifiedPhone = User.FindFirst("phone_number")?.Value;
        var verifiedPhoneDigits = new string((verifiedPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        var listingPhoneDigits = new string((dto.ContactPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (verifiedPhoneDigits.Length < 10 || listingPhoneDigits.Length < 10 || !verifiedPhoneDigits.EndsWith(listingPhoneDigits[^10..], StringComparison.Ordinal))
            return BadRequest("The property contact number must match the Firebase-verified seller mobile number.");
        if (!string.IsNullOrWhiteSpace(dto.IdempotencyKey))
        {
            var prior = await db.PropertyListings.AsNoTracking().SingleOrDefaultAsync(x => x.OwnerFirebaseUid == uid && x.IdempotencyKey == dto.IdempotencyKey);
            if (prior != null) return Ok(new { prior.Id, prior.ReferenceId, prior.Status, alreadySubmitted = true });
        }
        var owner = await db.MarketplaceUsers.SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        var canListProperty = await db.MarketplaceUserRoles.AnyAsync(x =>
            x.User.FirebaseUid == uid && (x.Role == "Seller" || x.Role == "Agent"));
        if (!canListProperty) return Forbid();
        var listedByType = string.IsNullOrWhiteSpace(dto.ListedByType) ? "Owner" : dto.ListedByType;
        if (listedByType is not ("Owner" or "Agent")) return BadRequest("Choose whether you are listing as Owner or Agent.");
        if (dto.ListingType == "Rent" && dto.RentPeriod is not ("Monthly" or "Yearly")) return BadRequest("Choose whether rent is quoted monthly or yearly.");
        if (owner == null || owner.SellerVerificationStatus != "Verified" || owner.SellerStatus != "Active")
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Your Seller account must be verified and active before you can submit a property listing." });
        if (dto.Videos is { Count: > 4 }) return BadRequest("You can add up to 4 property videos.");
        if (dto.Videos?.Any(v => string.IsNullOrWhiteSpace(v.Url) || string.IsNullOrWhiteSpace(v.ThumbnailUrl) ||
            !Uri.TryCreate(v.Url, UriKind.Absolute, out var videoUri) || videoUri.Scheme != Uri.UriSchemeHttps ||
            !Uri.TryCreate(v.ThumbnailUrl, UriKind.Absolute, out var thumbnailUri) || thumbnailUri.Scheme != Uri.UriSchemeHttps) == true)
            return BadRequest("Each video must include a valid secure video URL and thumbnail URL.");
        var p = new PropertyListing
        {
            ReferenceId = "SH-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            OwnerFirebaseUid = uid, IdempotencyKey = string.IsNullOrWhiteSpace(dto.IdempotencyKey) ? null : dto.IdempotencyKey.Trim(), ListedByType = listedByType, Title = dto.Title, PropertyType = dto.PropertyType, ListingType = dto.ListingType, RentPeriod = dto.ListingType == "Rent" ? dto.RentPeriod : null,
            Description = dto.Description ?? "", Price = dto.Price, LandArea = dto.LandArea, LandAreaUnit = dto.LandAreaUnit,
            City = dto.City, Locality = dto.Locality, Address = dto.Address ?? "", PinCode = dto.PinCode ?? "",
            Latitude = dto.Latitude, Longitude = dto.Longitude, ContactPhone = dto.ContactPhone,
            ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls),
            AiVisualizationImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.AiVisualizationImageUrls ?? new List<string>()),
            VideosJson = System.Text.Json.JsonSerializer.Serialize(dto.Videos ?? new List<PropertyVideoDto>()), Status = "Pending"
        };
        db.PropertyListings.Add(p);
        await ClaimPropertyMediaAsync(uid, p.ImagesJson, p.VideosJson, p.AiVisualizationImagesJson);
        await db.SaveChangesAsync();
        return Created("/api/marketplace/properties/" + p.Id, new { p.Id, p.ReferenceId, p.Status });
    }

    [Authorize]
    [HttpPost("admin/properties")]
    public async Task<IActionResult> CreateAdminProperty(CreatePropertyDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        if (!IsAdmin) return Forbid();
        if (dto.ListingType == "Rent" && dto.RentPeriod is not ("Monthly" or "Yearly")) return BadRequest("Choose whether rent is quoted monthly or yearly.");
        if (dto.Price <= 0 || string.IsNullOrWhiteSpace(dto.ContactPhone) ||
            string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.City) ||
            string.IsNullOrWhiteSpace(dto.Locality)) return BadRequest("Complete the required property details.");
        if (dto.Videos is { Count: > 4 }) return BadRequest("You can add up to 4 property videos.");
        var status = string.IsNullOrWhiteSpace(dto.Status) ? "Published" : dto.Status;
        if (status != "Published" && status != "Pending") return BadRequest("Status must be Published or Pending.");
        var p = new PropertyListing
        {
            ReferenceId = "SH-" + DateTime.UtcNow.ToString("yyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            OwnerFirebaseUid = uid, ListedByType = "Admin", Title = dto.Title, PropertyType = dto.PropertyType, ListingType = dto.ListingType, RentPeriod = dto.ListingType == "Rent" ? dto.RentPeriod : null,
            Description = dto.Description ?? "", Price = dto.Price, LandArea = dto.LandArea, LandAreaUnit = dto.LandAreaUnit,
            City = dto.City, Locality = dto.Locality, Address = dto.Address ?? "", PinCode = dto.PinCode ?? "",
            Latitude = dto.Latitude, Longitude = dto.Longitude, ContactPhone = dto.ContactPhone,
            ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls ?? new List<string>()),
            AiVisualizationImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.AiVisualizationImageUrls ?? new List<string>()),
            VideosJson = System.Text.Json.JsonSerializer.Serialize(dto.Videos ?? new List<PropertyVideoDto>()), Status = status
        };
        db.PropertyListings.Add(p);
        await ClaimPropertyMediaAsync(FirebaseUid ?? string.Empty, p.ImagesJson, p.VideosJson, p.AiVisualizationImagesJson);
        AddAdminActivity("Created property listing", "PropertyListing", p.ReferenceId, $"Admin created {p.Title} ({status})");
        await db.SaveChangesAsync();
        return Created("/api/marketplace/properties/" + p.Id, new { p.Id, p.ReferenceId, p.Status });
    }

    [Authorize]
    [HttpPut("admin/properties/{id:int}")]
    public async Task<IActionResult> UpdateAdminProperty(int id, CreatePropertyDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (dto.ListingType == "Rent" && dto.RentPeriod is not ("Monthly" or "Yearly")) return BadRequest("Choose whether rent is quoted monthly or yearly.");
        if (dto.Price <= 0 || string.IsNullOrWhiteSpace(dto.ContactPhone) ||
            string.IsNullOrWhiteSpace(dto.Title) || string.IsNullOrWhiteSpace(dto.City) ||
            string.IsNullOrWhiteSpace(dto.Locality)) return BadRequest("Complete the required property details.");
        if (dto.Videos is { Count: > 4 }) return BadRequest("You can add up to 4 property videos.");
        var listing = await db.PropertyListings.SingleOrDefaultAsync(x => x.Id == id);
        if (listing == null) return NotFound();
        var status = string.IsNullOrWhiteSpace(dto.Status) ? listing.Status : dto.Status;
        if (status is not ("Published" or "Pending" or "Rejected" or "NeedsChanges"))
            return BadRequest("Unsupported property status.");
        listing.Title = dto.Title.Trim();
        listing.PropertyType = dto.PropertyType;
        listing.ListingType = dto.ListingType;
        listing.RentPeriod = dto.ListingType == "Rent" ? dto.RentPeriod : null;
        listing.Description = dto.Description ?? "";
        listing.Price = dto.Price;
        listing.LandArea = dto.LandArea;
        listing.LandAreaUnit = dto.LandAreaUnit;
        listing.City = dto.City.Trim();
        listing.Locality = dto.Locality.Trim();
        listing.Address = dto.Address ?? "";
        listing.PinCode = dto.PinCode ?? "";
        listing.Latitude = dto.Latitude;
        listing.Longitude = dto.Longitude;
        listing.ContactPhone = dto.ContactPhone.Trim();
        listing.ImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.ImageUrls ?? new List<string>());
        listing.AiVisualizationImagesJson = System.Text.Json.JsonSerializer.Serialize(dto.AiVisualizationImageUrls ?? new List<string>());
        listing.VideosJson = System.Text.Json.JsonSerializer.Serialize(dto.Videos ?? new List<PropertyVideoDto>());
        listing.Status = status;
        listing.UpdatedAt = DateTime.UtcNow;
        AddAdminActivity("Updated property listing", "PropertyListing", listing.ReferenceId, $"Admin updated {listing.Title}");
        await ClaimPropertyMediaAsync(listing.OwnerFirebaseUid, listing.ImagesJson, listing.VideosJson, listing.AiVisualizationImagesJson);
        await db.SaveChangesAsync();
        return Ok(new { listing.Id, listing.ReferenceId, listing.Status, listing.UpdatedAt });
    }

    [Authorize]
    [HttpPut("properties/{id:int}/moderation")]
    public async Task<IActionResult> ModerateProperty(int id, ModeratePropertyDto dto)
    {
        if (!IsAdmin) return Forbid();
        var listing = await db.PropertyListings.FindAsync(id);
        if (listing == null) return NotFound();
        if (dto.Status != "Published" && dto.Status != "Rejected" && dto.Status != "NeedsChanges") return BadRequest("Unsupported moderation status.");
        listing.Status = dto.Status;
        listing.UpdatedAt = DateTime.UtcNow;
        AddAdminActivity("Moderated property", "PropertyListing", listing.Id.ToString(), $"Property {listing.ReferenceId} changed to {dto.Status}");
        await db.SaveChangesAsync();
        return Ok(new { listing.Id, listing.ReferenceId, listing.Status, listing.UpdatedAt });
    }

    [Authorize]
    [HttpPost("properties/{id:int}/enquiries")]
    public async Task<IActionResult> Enquiry(int id, PropertyEnquiryDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var verifiedPhone = User.FindFirst("phone_number")?.Value;
        var verifiedDigits = new string((verifiedPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        var suppliedDigits = new string((dto.Phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (verifiedDigits.Length < 10 || suppliedDigits.Length < 10 ||
            !verifiedDigits.EndsWith(suppliedDigits[^10..], StringComparison.Ordinal))
            return BadRequest("The contact number must match the Firebase-verified mobile number.");
        if (!await db.PropertyListings.AnyAsync(x => x.Id == id && x.Status == "Published")) return NotFound();
        var listing = await db.PropertyListings.AsNoTracking().SingleAsync(x => x.Id == id);
        var e = new PropertyEnquiry { PropertyListingId = id, EnquirerFirebaseUid = uid, Name = dto.Name, Phone = verifiedPhone!, Message = dto.Message ?? "" };
        await using var transaction = await db.Database.BeginTransactionAsync();
        db.PropertyEnquiries.Add(e);
        await db.SaveChangesAsync();
        db.AdminNotifications.Add(new AdminNotification { Title = "New property enquiry", Message = $"{e.Name} enquired about {listing.Title} ({listing.ReferenceId}).", Type = "PropertyEnquiry", RelatedEntityId = e.Id, ReferenceId = listing.ReferenceId, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        try { await adminNotifier.SendAsync("New property enquiry", $"{e.Name} enquired about {listing.Title}.", listing.ReferenceId); }
        catch (Exception) { /* The enquiry and admin inbox record are already committed. */ }
        return Ok(new { e.Id, e.Status, e.CreatedAt });
    }

    [Authorize]
    [HttpPost("properties/{id:int}/visits")]
    public async Task<IActionResult> Visit(int id, PropertyVisitDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var verifiedPhone = User.FindFirst("phone_number")?.Value;
        var verifiedDigits = new string((verifiedPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        var suppliedDigits = new string((dto.Phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (verifiedDigits.Length < 10 || suppliedDigits.Length < 10 ||
            !verifiedDigits.EndsWith(suppliedDigits[^10..], StringComparison.Ordinal))
            return BadRequest("The contact number must match the Firebase-verified mobile number.");
        var unlocked = await db.PropertyPayments.AnyAsync(x => x.PropertyListingId == id && x.CustomerFirebaseUid == uid && x.Purpose == "Unlock" && x.Status == "Approved");
        if (!unlocked) return StatusCode(StatusCodes.Status403Forbidden, new { message = "A ₹49 property unlock must be approved before you can book a visit." });
        if (string.IsNullOrWhiteSpace(dto.UpiTransactionReference) || string.IsNullOrWhiteSpace(dto.PaymentScreenshotUrl))
            return BadRequest("The separate ₹499 visit payment reference and screenshot are required.");
        if (!IsValidPropertyPaymentProofUrl(dto.PaymentScreenshotUrl))
            return BadRequest("Upload a valid visit payment screenshot using the Saha-yak payment proof uploader.");
        var listing = await db.PropertyListings.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id && x.Status == "Published");
        if (listing == null) return NotFound();
        var localToday = DateTime.UtcNow.AddMinutes(dto.UtcOffsetMinutes).Date;
        if (dto.PreferredDate.Date < localToday) return BadRequest("Choose today or a future date for the property visit.");

        // A previous request may have committed the visit/payment but failed while
        // serializing the response. Reuse that submission when the customer retries.
        if (!Guid.TryParse(dto.IdempotencyKey, out _)) return BadRequest("A valid submission key is required. Please retry the visit payment submission.");
        var keyedVisitPayment = await db.PropertyPayments.AsNoTracking().SingleOrDefaultAsync(x => x.IdempotencyKey == dto.IdempotencyKey && x.CustomerFirebaseUid == uid && x.PropertyListingId == id && x.Purpose == "Visit");
        if (keyedVisitPayment?.PropertyVisitId is int keyedVisitId)
        {
            var priorVisit = await db.PropertyVisits.AsNoTracking().SingleOrDefaultAsync(x => x.Id == keyedVisitId);
            if (priorVisit != null) return Ok(new { priorVisit.Id, visitStatus = priorVisit.Status, visitPaymentStatus = priorVisit.PaymentStatus, priorVisit.CreatedAt, paymentStatus = keyedVisitPayment.Status, alreadySubmitted = true });
        }
        var transactionReference = dto.UpiTransactionReference.Trim();
        var existingPayment = await db.PropertyPayments.AsNoTracking().FirstOrDefaultAsync(x =>
            x.PropertyListingId == id && x.CustomerFirebaseUid == uid &&
            x.Purpose == "Visit" && x.UpiTransactionReference == transactionReference);
        if (existingPayment?.PropertyVisitId is int existingVisitId)
        {
            var existingVisit = await db.PropertyVisits.AsNoTracking().SingleOrDefaultAsync(x => x.Id == existingVisitId);
            if (existingVisit != null)
                return Ok(new { existingVisit.Id, visitStatus = existingVisit.Status, visitPaymentStatus = existingVisit.PaymentStatus, existingVisit.CreatedAt, paymentStatus = existingPayment.Status, alreadySubmitted = true });
        }

        await using var transaction = await db.Database.BeginTransactionAsync();
        var v = new PropertyVisit
        {
            PropertyListingId = id, VisitorFirebaseUid = uid, Name = dto.Name, Phone = verifiedPhone!,
            PreferredDate = DateTime.SpecifyKind(dto.PreferredDate, DateTimeKind.Utc), PreferredTime = dto.PreferredTime,
            PaymentStatus = "Payment Pending"
        };
        db.PropertyVisits.Add(v);
        await db.SaveChangesAsync();
        var payment = new PropertyPayment {
            PropertyListingId = id, PropertyVisitId = v.Id, CustomerFirebaseUid = uid, CustomerName = dto.Name.Trim(),
            Phone = verifiedPhone!, Purpose = "Visit", IdempotencyKey = dto.IdempotencyKey, Amount = 499, UpiTransactionReference = dto.UpiTransactionReference.Trim(),
            PaymentScreenshotUrl = dto.PaymentScreenshotUrl, Status = "Pending", CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow
        };
        db.PropertyPayments.Add(payment);
        db.AdminNotifications.Add(new AdminNotification { Title = "Property visit payment submitted", Message = $"{v.Name} submitted ₹499 visit payment for {listing.Title} ({listing.ReferenceId}).", Type = "PropertyVisit", RelatedEntityId = v.Id, ReferenceId = listing.ReferenceId, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        try { await adminNotifier.SendAsync("Property visit payment submitted", $"{v.Name} submitted ₹499 for a visit to {listing.Title}.", listing.ReferenceId); }
        catch (Exception) { /* Visit, payment and admin inbox record are already committed. */ }
        return Ok(new { v.Id, visitStatus = v.Status, visitPaymentStatus = v.PaymentStatus, v.CreatedAt, paymentStatus = payment.Status });
    }
}

public class UpsertMarketplaceUserDto
{
    [Required, MaxLength(20)] public string Phone { get; set; } = "";
    [Required, MaxLength(120)] public string DisplayName { get; set; } = "";
    public string PreferredLanguage { get; set; } = "en";
    public List<string> Roles { get; set; } = new();
}
public class ApplyServiceProviderDto
{
    [Required, MaxLength(120)] public string DisplayName { get; set; } = "";
    [Required] public List<string> ServiceAreas { get; set; } = new();
    [Required] public List<string> Services { get; set; } = new();
}
public class UpsertProviderDto
{
    [Required, MaxLength(120)] public string DisplayName { get; set; } = "";
    [Required, MaxLength(100)] public string PrimaryCategory { get; set; } = "";
    public List<string> ServiceAreas { get; set; } = new();
    [MaxLength(1000)] public string? Bio { get; set; }
}
public class ModerateMarketplaceAccountDto
{
    [Required] public string VerificationStatus { get; set; } = "Pending";
    [Required] public string Status { get; set; } = "Active";
}
public class CreatePropertyDto
{
    [MaxLength(64)] public string? IdempotencyKey { get; set; }
    [Required, MaxLength(160)] public string Title { get; set; } = "";
    [Required, MaxLength(40)] public string PropertyType { get; set; } = "";
    [Required, MaxLength(20)] public string ListingType { get; set; } = "Sale";
    [MaxLength(20)] public string? RentPeriod { get; set; }
    [MaxLength(20)] public string ListedByType { get; set; } = "Owner";
    [MaxLength(3000)] public string? Description { get; set; }
    [Range(typeof(decimal), "0.01", "999999999999")] public decimal Price { get; set; }
    public decimal? LandArea { get; set; }
    public string? LandAreaUnit { get; set; }
    [Required, MaxLength(100)] public string City { get; set; } = "";
    [Required, MaxLength(120)] public string Locality { get; set; } = "";
    [Required, MinLength(8), MaxLength(500)] public string Address { get; set; } = "";
    public string? PinCode { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    [Required, MaxLength(20)] public string ContactPhone { get; set; } = "";
    public List<string> ImageUrls { get; set; } = new();
    public List<string> AiVisualizationImageUrls { get; set; } = new();
    public List<PropertyVideoDto> Videos { get; set; } = new();
    public string? Status { get; set; }
}
public class PropertyVideoDto
{
    [Required, MaxLength(1000)] public string Url { get; set; } = "";
    [Required, MaxLength(1000)] public string ThumbnailUrl { get; set; } = "";
}

public class PropertyEnquiryDto
{
    [Required, MaxLength(120)] public string Name { get; set; } = "";
    [Required, MaxLength(20)] public string Phone { get; set; } = "";
    [MaxLength(1500)] public string? Message { get; set; }
}
public class PropertyVisitDto
{
    [Required, MaxLength(64)] public string IdempotencyKey { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string Name { get; set; } = "";
    [Required, MaxLength(20)] public string Phone { get; set; } = "";
    public DateTime PreferredDate { get; set; }
    [Range(-840, 840)] public int UtcOffsetMinutes { get; set; }
    [Required, MaxLength(40)] public string PreferredTime { get; set; } = "";
    [Required, MaxLength(100)] public string UpiTransactionReference { get; set; } = "";
    [Required, MaxLength(1000)] public string PaymentScreenshotUrl { get; set; } = "";
}
public class PropertyUnlockPaymentDto
{
    [Required, MaxLength(64)] public string IdempotencyKey { get; set; } = string.Empty;
    [Required, MaxLength(120)] public string Name { get; set; } = "";
    [Required, MaxLength(20)] public string Phone { get; set; } = "";
    [Required, MaxLength(100)] public string UpiTransactionReference { get; set; } = "";
    [Required, MaxLength(1000)] public string PaymentScreenshotUrl { get; set; } = "";
}
public class ReviewPropertyPaymentDto
{
    [Required] public string Status { get; set; } = "";
    [MaxLength(500)] public string? AdminNote { get; set; }
}
public class ModeratePropertyDto { [Required] public string Status { get; set; } = ""; }

public class SavedAddressDto
{
    [Required, MaxLength(1000)] public string FormattedAddress { get; set; } = "";
    [MaxLength(120)] public string HouseNumber { get; set; } = "";
    [MaxLength(200)] public string Road { get; set; } = "";
    [MaxLength(200)] public string Neighbourhood { get; set; } = "";
    [MaxLength(200)] public string Suburb { get; set; } = "";
    [Required, MaxLength(120)] public string City { get; set; } = "";
    [MaxLength(120)] public string District { get; set; } = "";
    [MaxLength(120)] public string State { get; set; } = "";
    [MaxLength(20)] public string Postcode { get; set; } = "";
    [MaxLength(100)] public string Country { get; set; } = "";
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
}
