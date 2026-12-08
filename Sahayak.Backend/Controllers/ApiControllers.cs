using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Sahayak.Backend.Models;
using Sahayak.Backend.Services;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RequestsController : ControllerBase
{
    private readonly IServiceRequestService _requestService;

    public RequestsController(IServiceRequestService requestService)
    {
        _requestService = requestService;
    }

    private bool IsAdmin => User.HasClaim("admin", "true");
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
        var result = await _requestService.CreateRequestAsync(dto, uid);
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
        var hasProviderRole = User.HasClaim("role", "Provider");
        // The verified Firebase identity is also checked against the persisted provider role.
        if (!hasProviderRole) return Forbid();
        return Ok(await _requestService.GetRequestsForProviderAsync(uid));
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
            return result == null ? NotFound() : Ok(result);
        }
        catch (InvalidOperationException ex) { return BadRequest(ex.Message); }
    }

    [Authorize]
    [HttpPut("{id}/provider-status")]
    public async Task<ActionResult<ServiceRequestDto>> UpdateProviderStatus(int id, [FromBody] UpdateServiceRequestStatusDto dto)
    {
        var uid = FirebaseUid;
        if (string.IsNullOrWhiteSpace(uid) || !User.HasClaim("role", "Provider")) return Forbid();
        try
        {
            var result = await _requestService.UpdateProviderStatusAsync(id, uid, dto.Status);
            return result == null ? NotFound() : Ok(result);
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
        if (result == null)
            return NotFound();
        return Ok(result);
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteRequest(int id)
    {
        if (!IsAdmin) return Forbid();
        var success = await _requestService.DeleteRequestAsync(id);
        if (!success)
            return NotFound();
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

    public CategoriesController(ICategoryService categoryService)
    {
        _categoryService = categoryService;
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

    public ServiceItemsController(IServiceItemService serviceItemService)
    {
        _serviceItemService = serviceItemService;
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
}

[ApiController]
[Route("api/[controller]")]
public class AdminController : ControllerBase
{
    private readonly IServiceRequestService _requestService;
    private readonly IConfiguration _configuration;

    public AdminController(IServiceRequestService requestService, IConfiguration configuration)
    {
        _requestService = requestService;
        _configuration = configuration;
    }

    [HttpPost("login")]
    public ActionResult<LoginResponseDto> Login([FromBody] LoginDto dto)
    {
        var adminPassword = _configuration["AdminSettings:Password"] ?? "sahayak";
        
        if (dto.Password == adminPassword)
        {
            return Ok(new LoginResponseDto
            {
                Success = true,
                Message = "Login successful",
                Token = GenerateSimpleToken()
            });
        }

        return Unauthorized(new LoginResponseDto
        {
            Success = false,
            Message = "Invalid password"
        });
    }

    [Authorize]
    [HttpGet("stats")]
    public async Task<ActionResult<AdminStatsDto>> GetStats()
    {
        if (!User.HasClaim("admin", "true")) return Forbid();
        var stats = await _requestService.GetStatsAsync();
        return Ok(stats);
    }

    private static string GenerateSimpleToken()
    {
        return Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(DateTime.UtcNow.Ticks.ToString()));
    }
}
