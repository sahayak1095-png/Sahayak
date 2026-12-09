using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Sahayak.Backend.Models;
using Sahayak.Backend.Services;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RequestsController : ControllerBase
{
    private readonly IServiceRequestService _requestService;
    private readonly SahayakContext _db;

    public RequestsController(IServiceRequestService requestService, SahayakContext db)
    {
        _requestService = requestService;
        _db = db;
    }

    private async Task RecordAdminActivityAsync(string action, string entityType, string entityId, string summary)
    {
        var actor = FirebaseUid;
        if (string.IsNullOrWhiteSpace(actor)) return;
        _db.AdminActivityLogs.Add(new AdminActivityLog
        {
            ActorFirebaseUid = actor,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            Summary = summary,
            CreatedAt = DateTime.UtcNow
        });
        await _db.SaveChangesAsync();
    }

    private bool IsAdmin => User.HasClaim("admin", "true");

    private void AddNotification(string recipientUid, string title, string message, string type, string entityType, string entityId)
    {
        if (string.IsNullOrWhiteSpace(recipientUid)) return;
        _db.MarketplaceNotifications.Add(new MarketplaceNotification
        {
            RecipientFirebaseUid = recipientUid, Title = title, Message = message, Type = type,
            RelatedEntityType = entityType, RelatedEntityId = entityId, CreatedAt = DateTime.UtcNow
        });
    }
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

    [Authorize]
    [HttpPost("create")]
    public async Task<ActionResult<ServiceRequestDto>> CreateRequest([FromBody] CreateServiceRequestDto dto)
    {
        var verifiedPhone = User.FindFirst("phone_number")?.Value;
        var verifiedDigits = new string((verifiedPhone ?? string.Empty).Where(char.IsDigit).ToArray());
        var suppliedDigits = new string((dto.Phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (verifiedDigits.Length < 10 || suppliedDigits.Length < 10 ||
            !verifiedDigits.EndsWith(suppliedDigits[^10..], StringComparison.Ordinal))
            return BadRequest("The request phone number must match the Firebase-verified mobile number.");

        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        await using var transaction = await _db.Database.BeginTransactionAsync();
        var result = await _requestService.CreateRequestAsync(dto, uid);
        var now = DateTime.UtcNow;
        _db.ServicePayments.Add(new ServicePayment
        {
            ServiceRequestId = result.Id,
            Status = "Pending Verification",
            Amount = 99m,
            Method = "UPI",
            AdminNote = "Customer confirmed UPI payment initiation. Admin must verify receipt before assigning a provider.",
            UpdatedByFirebaseUid = uid,
            CreatedAt = now,
            UpdatedAt = now
        });
        result.Status = "Payment Pending";
        result.PaymentStatus = "Pending Verification";
        result.BookingFeeAmount = 99m;
        AddNotification(uid, "Booking submitted — payment verification pending",
            $"Your ₹99 booking fee for {result.ReferenceId} is awaiting admin verification. A provider will be assigned after payment is confirmed.",
            "Payment", "ServiceRequest", result.Id.ToString());
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();
        return CreatedAtAction(nameof(GetRequest), new { id = result.Id }, result);
    }

    [Authorize]
    [HttpGet("{id}")]
    public async Task<ActionResult<ServiceRequestDto>> GetRequest(int id)
    {
        var result = await _requestService.GetRequestAsync(id);
        if (result == null) return NotFound();
        if (!IsAdmin && result.FirebaseUid != FirebaseUid) return Forbid();
        return result;
    }

    [Authorize]
    [HttpGet("mine")]
    public async Task<ActionResult<List<ServiceRequestDto>>> GetMyRequests()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        return Ok(await _requestService.GetRequestsForUserAsync(uid));
    }

    [Authorize]
    [HttpGet("provider/mine")]
    public async Task<ActionResult<List<ServiceRequestDto>>> GetProviderRequests()
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        if (!await _requestService.IsProviderAsync(uid)) return Forbid();
        var requests = await _requestService.GetRequestsForProviderAsync(uid);
        var ids = requests.Select(x => x.Id).ToList();
        var payments = await _db.ServicePayments.AsNoTracking().Where(x => ids.Contains(x.ServiceRequestId))
            .ToDictionaryAsync(x => x.ServiceRequestId);
        foreach (var request in requests)
        {
            if (payments.TryGetValue(request.Id, out var payment))
            {
                request.PaymentStatus = payment.Status;
                request.BookingFeeAmount = payment.Amount ?? 0m;
            }
            else
            {
                request.PaymentStatus = "Not tracked (legacy booking)";
                request.BookingFeeAmount = 0m;
            }
        }
        return Ok(requests);
    }

    [Authorize]
    [HttpPut("{id}/provider-decision")]
    public async Task<ActionResult<ServiceRequestDto>> DecideProviderBooking(int id, [FromBody] ProviderBookingDecisionDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid) || !await _requestService.IsProviderAsync(uid)) return Forbid();
        if (dto.Decision != "Accepted" && dto.Decision != "Rejected")
            return BadRequest("Choose Accept or Reject.");
        var providerProfile = await _db.ServiceProviderProfiles.AsNoTracking().SingleOrDefaultAsync(x => x.FirebaseUid == uid);
        if (providerProfile == null || providerProfile.VerificationStatus != "Verified" || providerProfile.Status != "Active")
            return Forbid();
        var booking = await _db.ServiceRequests.SingleOrDefaultAsync(x => x.Id == id && x.AssignedProviderFirebaseUid == uid);
        if (booking == null) return NotFound();
        if (booking.Status != "Assigned") return BadRequest("Only newly assigned bookings can be accepted or rejected.");
        var payment = await _db.ServicePayments.SingleOrDefaultAsync(x => x.ServiceRequestId == id);
        if (payment == null || payment.Status != "Paid" || payment.Amount != 99m)
            return BadRequest("This booking is not available until the exact ₹99 payment is verified.");
        var now = DateTime.UtcNow;
        booking.Status = dto.Decision;
        booking.UpdatedAt = now;
        if (dto.Decision == "Rejected" && payment != null)
        {
            payment.Status = "Refund Due";
            payment.AdminNote = "Provider rejected this booking. Admin must issue the full ₹99 refund and then mark it Refunded.";
            payment.UpdatedByFirebaseUid = uid;
            payment.UpdatedAt = now;
        }
        if (!string.IsNullOrWhiteSpace(booking.FirebaseUid))
        {
            var message = dto.Decision == "Accepted"
                ? $"Your booking {booking.ReferenceId} has been accepted by the provider."
                : $"Your booking {booking.ReferenceId} was rejected by the provider. A full ₹99 refund is due; Saha-yak admin will process and confirm it.";
            AddNotification(booking.FirebaseUid, dto.Decision == "Accepted" ? "Booking accepted" : "Booking rejected — refund due",
                message, dto.Decision == "Accepted" ? "Booking" : "Payment", "ServiceRequest", id.ToString());
        }
        await _db.SaveChangesAsync();
        var result = await _requestService.GetRequestAsync(id);
        if (result != null && payment != null)
        {
            result.PaymentStatus = payment.Status;
            result.BookingFeeAmount = payment.Amount ?? 0m;
        }
        return Ok(result);
    }

    [Authorize]
    [HttpPut("{id}/assign")]
    public async Task<ActionResult<ServiceRequestDto>> AssignProvider(int id, [FromBody] AssignServiceProviderDto dto)
    {
        if (!IsAdmin) return Forbid();
        if (string.IsNullOrWhiteSpace(dto.ProviderFirebaseUid)) return BadRequest("A provider must be selected.");
        try
        {
            var result = await _requestService.AssignProviderAsync(id, dto.ProviderFirebaseUid);
            if (result == null) return NotFound();
            AddNotification(dto.ProviderFirebaseUid, "New job assigned", $"Booking {result.ReferenceId} has been assigned to you.", "Assignment", "ServiceRequest", id.ToString());
            if (!string.IsNullOrWhiteSpace(result.FirebaseUid))
                AddNotification(result.FirebaseUid, "Provider assigned", $"A service provider has been assigned to booking {result.ReferenceId}.", "Booking", "ServiceRequest", id.ToString());
            await _db.SaveChangesAsync();
            await RecordAdminActivityAsync("Assigned provider", "ServiceRequest", id.ToString(),
                $"Booking {result.ReferenceId} assigned to provider {dto.ProviderFirebaseUid}");
            return Ok(result);
        }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [Authorize]
    [HttpPut("{id}/provider-status")]
    public async Task<ActionResult<ServiceRequestDto>> UpdateProviderStatus(int id, [FromBody] UpdateServiceRequestStatusDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid) || !await _requestService.IsProviderAsync(uid)) return Forbid();
        try
        {
            var result = await _requestService.UpdateProviderStatusAsync(id, uid, dto.Status);
            if (result == null) return NotFound();
            if (!string.IsNullOrWhiteSpace(result.FirebaseUid))
                AddNotification(result.FirebaseUid, "Booking updated", $"Your booking {result.ReferenceId} is now {result.Status}.", "Booking", "ServiceRequest", id.ToString());
            await _db.SaveChangesAsync();
            return Ok(result);
        }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [Authorize]
    [HttpGet("reference/{referenceId}")]
    public async Task<ActionResult<ServiceRequestDto>> GetRequestByReference(string referenceId)
    {
        var result = await _requestService.GetRequestByReferenceAsync(referenceId);
        if (result == null) return NotFound();
        if (!IsAdmin && result.FirebaseUid != FirebaseUid) return Forbid();
        return result;
    }

    [Authorize]
    [HttpGet("all")]
    public async Task<ActionResult<List<ServiceRequestDto>>> GetAllRequests([FromQuery] string? status = null, [FromQuery] string? search = null)
    {
        if (!IsAdmin) return Forbid();
        var results = await _requestService.GetAllRequestsAsync(status, search);
        return Ok(results);
    }

    [Authorize]
    [HttpPut("{id}/status")]
    public async Task<ActionResult<ServiceRequestDto>> UpdateStatus(int id, [FromBody] UpdateServiceRequestStatusDto dto)
    {
        if (!IsAdmin) return Forbid();
        var result = await _requestService.UpdateStatusAsync(id, dto.Status);
        if (result == null) return NotFound();
        if (!string.IsNullOrWhiteSpace(result.FirebaseUid))
            AddNotification(result.FirebaseUid, "Booking status updated", $"Your booking {result.ReferenceId} is now {result.Status}.", "Booking", "ServiceRequest", id.ToString());
        await _db.SaveChangesAsync();
        await RecordAdminActivityAsync("Updated booking status", "ServiceRequest", id.ToString(),
            $"Booking {result.ReferenceId} status changed to {dto.Status}");
        return Ok(result);
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteRequest(int id)
    {
        if (!IsAdmin) return Forbid();
        var success = await _requestService.DeleteRequestAsync(id);
        if (!success) return NotFound();
        await RecordAdminActivityAsync("Deleted booking", "ServiceRequest", id.ToString(),
            $"Service booking #{id} was deleted");
        return NoContent();
    }

    [Authorize]
    [HttpGet("stats")]
    public async Task<ActionResult<AdminStatsDto>> GetStats()
    {
        if (!IsAdmin) return Forbid();
        var stats = await _requestService.GetStatsAsync();
        return Ok(stats);
    }
}

[ApiController]
[Route("api/[controller]")]
public class CategoriesController : ControllerBase
{
    private readonly ICategoryService _categoryService;
    private readonly SahayakContext _db;
    private bool IsAdmin => User.HasClaim("admin", "true");
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

    public CategoriesController(ICategoryService categoryService, SahayakContext db)
    {
        _categoryService = categoryService;
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<List<ServiceCategoryDto>>> GetCategories()
    {
        var categories = await _categoryService.GetAllCategoriesAsync();
        return Ok(categories);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ServiceCategoryDto>> GetCategory(int id)
    {
        var category = await _categoryService.GetCategoryAsync(id);
        if (category == null)
            return NotFound();
        return Ok(category);
    }

    [Authorize]
    [HttpGet("admin/list")]
    public async Task<IActionResult> AdminList()
    {
        if (!IsAdmin) return Forbid();
        var rows = await _db.ServiceCategories.AsNoTracking().OrderBy(x => x.Name)
            .Select(x => new { x.Id, x.Name, x.Icon, Items = x.Items.Select(i => new { i.Id, i.Name }).ToList() })
            .ToListAsync();
        return Ok(rows);
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateCategory([FromBody] ManageServiceCategoryDto dto)
    {
        if (!IsAdmin) return Forbid();
        var name = dto.Name.Trim();
        if (name.Length == 0) return BadRequest("Category name is required.");
        if (await _db.ServiceCategories.AnyAsync(x => x.Name.ToLower() == name.ToLower()))
            return Conflict("A category with this name already exists.");
        var category = new ServiceCategory { Name = name, Icon = (dto.Icon ?? "").Trim() };
        _db.ServiceCategories.Add(category);
        AddActivity("Created service category", "ServiceCategory", "new", $"Created service category {name}");
        await _db.SaveChangesAsync();
        return Created($"/api/categories/{category.Id}", new { category.Id, category.Name, category.Icon });
    }

    [Authorize]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateCategory(int id, [FromBody] ManageServiceCategoryDto dto)
    {
        if (!IsAdmin) return Forbid();
        var category = await _db.ServiceCategories.FindAsync(id);
        if (category == null) return NotFound();
        var name = dto.Name.Trim();
        if (name.Length == 0) return BadRequest("Category name is required.");
        if (await _db.ServiceCategories.AnyAsync(x => x.Id != id && x.Name.ToLower() == name.ToLower()))
            return Conflict("A category with this name already exists.");
        category.Name = name;
        category.Icon = (dto.Icon ?? "").Trim();
        AddActivity("Updated service category", "ServiceCategory", id.ToString(), $"Updated service category to {name}");
        await _db.SaveChangesAsync();
        return Ok(new { category.Id, category.Name, category.Icon });
    }

    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteCategory(int id)
    {
        if (!IsAdmin) return Forbid();
        var category = await _db.ServiceCategories.Include(x => x.Items).SingleOrDefaultAsync(x => x.Id == id);
        if (category == null) return NotFound();
        var name = category.Name;
        _db.ServiceCategories.Remove(category);
        AddActivity("Deleted service category", "ServiceCategory", id.ToString(), $"Deleted service category {name} and its {category.Items.Count} service item(s)");
        await _db.SaveChangesAsync();
        return NoContent();
    }

    private void AddActivity(string action, string entityType, string entityId, string summary)
    {
        var actor = FirebaseUid;
        if (string.IsNullOrWhiteSpace(actor)) return;
        _db.AdminActivityLogs.Add(new AdminActivityLog { ActorFirebaseUid = actor, Action = action, EntityType = entityType, EntityId = entityId, Summary = summary });
    }
}

[ApiController]
[Route("api/[controller]")]
public class AreasController : ControllerBase
{
    private readonly IAreaService _areaService;

    public AreasController(IAreaService areaService)
    {
        _areaService = areaService;
    }

    [HttpGet]
    public async Task<ActionResult<List<AreaCoordinateDto>>> GetAreas()
    {
        var areas = await _areaService.GetAllAreasAsync();
        return Ok(areas);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<AreaCoordinateDto>> GetArea(int id)
    {
        var area = await _areaService.GetAreaAsync(id);
        if (area == null)
            return NotFound();
        return Ok(area);
    }
}

[ApiController]
[Route("api/[controller]")]
public class LogsController : ControllerBase
{
    private readonly IServiceLogService _logService;

    public LogsController(IServiceLogService logService)
    {
        _logService = logService;
    }

    [HttpGet("recent")]
    public async Task<ActionResult<List<ServiceLogDto>>> GetRecentLogs([FromQuery] int count = 6)
    {
        var logs = await _logService.GetRecentLogsAsync(count);
        return Ok(logs);
    }
}

[ApiController]
[Route("api/[controller]")]
public class ServiceItemsController : ControllerBase
{
    private readonly IServiceItemService _serviceItemService;
    private readonly SahayakContext _db;
    private bool IsAdmin => User.HasClaim("admin", "true");
    private string? FirebaseUid => User.FindFirst("user_id")?.Value ?? User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

    public ServiceItemsController(IServiceItemService serviceItemService, SahayakContext db)
    {
        _serviceItemService = serviceItemService;
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<List<ServiceItemDto>>> GetAllItems([FromQuery] string? search = null, [FromQuery] int? categoryId = null)
    {
        var items = await _serviceItemService.GetAllItemsAsync(search, categoryId);
        return Ok(items);
    }

    [HttpGet("category/{categoryId}")]
    public async Task<ActionResult<List<ServiceItemDto>>> GetItemsByCategory(int categoryId)
    {
        var items = await _serviceItemService.GetItemsByCategoryIdAsync(categoryId);
        return Ok(items);
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateItem([FromBody] ManageServiceItemDto dto)
    {
        if (!IsAdmin) return Forbid();
        var name = dto.Name.Trim();
        if (name.Length == 0) return BadRequest("Service name is required.");
        var category = await _db.ServiceCategories.FindAsync(dto.CategoryId);
        if (category == null) return BadRequest("Select an existing service category.");
        if (await _db.ServiceItems.AnyAsync(x => x.CategoryId == dto.CategoryId && x.Name.ToLower() == name.ToLower()))
            return Conflict("This service already exists in the selected category.");
        var item = new ServiceItem { Name = name, CategoryId = dto.CategoryId };
        _db.ServiceItems.Add(item);
        var actor = FirebaseUid;
        if (!string.IsNullOrWhiteSpace(actor))
            _db.AdminActivityLogs.Add(new AdminActivityLog { ActorFirebaseUid = actor, Action = "Created service item", EntityType = "ServiceItem", EntityId = "new", Summary = $"Added {name} to {category.Name}" });
        await _db.SaveChangesAsync();
        return Ok(new { item.Id, item.Name, item.CategoryId, CategoryName = category.Name });
    }

    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteItem(int id)
    {
        if (!IsAdmin) return Forbid();
        var item = await _db.ServiceItems.Include(x => x.Category).SingleOrDefaultAsync(x => x.Id == id);
        if (item == null) return NotFound();
        var actor = FirebaseUid;
        if (!string.IsNullOrWhiteSpace(actor))
            _db.AdminActivityLogs.Add(new AdminActivityLog { ActorFirebaseUid = actor, Action = "Deleted service item", EntityType = "ServiceItem", EntityId = id.ToString(), Summary = $"Removed {item.Name} from {item.Category?.Name ?? "service category"}" });
        _db.ServiceItems.Remove(item);
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

[ApiController]
[Route("api/[controller]")]
public class AdminController(IServiceRequestService requestService) : ControllerBase
{
    [HttpPost("login")]
    public ActionResult<LoginResponseDto> Login([FromBody] LoginDto dto)
    {
        return StatusCode(410, new LoginResponseDto
        {
            Success = false,
            Message = "Password-based admin login is disabled. Sign in with your verified Firebase mobile number and the trusted admin account."
        });
    }

    [Authorize]
    [HttpGet("stats")]
    public async Task<ActionResult<AdminStatsDto>> GetStats()
    {
        if (!User.HasClaim("admin", "true")) return Forbid();
        var stats = await requestService.GetStatsAsync();
        return Ok(stats);
    }
}


public class ManageServiceCategoryDto
{
    [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.MaxLength(100)]
    public string Name { get; set; } = string.Empty;
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public string? Icon { get; set; }
}

public class ManageServiceItemDto
{
    [System.ComponentModel.DataAnnotations.Required, System.ComponentModel.DataAnnotations.MaxLength(200)]
    public string Name { get; set; } = string.Empty;
    public int CategoryId { get; set; }
}
