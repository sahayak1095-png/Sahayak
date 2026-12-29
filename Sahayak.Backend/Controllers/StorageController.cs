using System.Security.Claims;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Controllers;

[ApiController]
[Route("api/storage")]
public class StorageController : ControllerBase
{
    private readonly SahayakContext _db;
    private readonly IConfiguration _configuration;

    public StorageController(SahayakContext db, IConfiguration configuration)
    {
        _db = db;
        _configuration = configuration;
    }

    [Authorize]
    [HttpPost("profile-photo/upload-url")]
    public IActionResult CreateProfilePhotoUploadUrl([FromBody] ResortMediaUploadRequest request)
    {
        var uid = User.FindFirst("user_id")?.Value
            ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg",
            [".png"] = "image/png", [".webp"] = "image/webp"
        };
        var extension = Path.GetExtension(request.FileName ?? string.Empty);
        if (!types.TryGetValue(extension, out var expectedType) ||
            !string.Equals(request.ContentType, expectedType, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Use a JPG, PNG or WebP profile photo.");
        if (request.SizeBytes <= 0 || request.SizeBytes > 5 * 1024 * 1024)
            return BadRequest("Profile photos must be 5 MB or smaller.");

        var accountId = _configuration["R2_ACCOUNT_ID"];
        var accessKey = _configuration["R2_ACCESS_KEY_ID"];
        var secretKey = _configuration["R2_SECRET_ACCESS_KEY"];
        var bucket = _configuration["R2_BUCKET_NAME"];
        var publicBaseUrl = _configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        if (new[] { accountId, accessKey, secretKey, bucket, publicBaseUrl }.Any(string.IsNullOrWhiteSpace))
            return StatusCode(503, "Profile photo storage is not configured on the server.");

        var objectKey = $"profile-photos/{uid}/{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var config = new AmazonS3Config
        {
            ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com",
            ForcePathStyle = true,
            AuthenticationRegion = "auto"
        };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var uploadUrl = client.GetPreSignedURL(new GetPreSignedUrlRequest
        {
            BucketName = bucket,
            Key = objectKey,
            Verb = HttpVerb.PUT,
            Expires = DateTime.UtcNow.AddMinutes(10),
            ContentType = expectedType
        });
        return Ok(new { uploadUrl, publicUrl = $"{publicBaseUrl}/{objectKey}", requiredHeaders = new { ContentType = expectedType } });
    }

    [Authorize]
    [HttpPost("property-photo/upload-url")]
    public async Task<IActionResult> CreatePropertyPhotoUploadUrl([FromBody] PropertyPhotoUploadRequest request)
    {
        var uid = User.FindFirst("user_id")?.Value
            ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();

        var hasSellerRole = await _db.MarketplaceUserRoles.AnyAsync(x =>
            x.User.FirebaseUid == uid && (x.Role == "Seller" || x.Role == "Agent"));
        if (!hasSellerRole) return Forbid();

        var contentTypes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png",
            [".webp"] = "image/webp"
        };
        var extension = Path.GetExtension(request.FileName ?? string.Empty);
        if (!contentTypes.TryGetValue(extension, out var expectedType) ||
            !string.Equals(expectedType, request.ContentType, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Only JPG, PNG or WebP property photos are supported.");
        if (request.SizeBytes <= 0 || request.SizeBytes > 8 * 1024 * 1024)
            return BadRequest("Each property photo must be 8 MB or smaller.");

        var accountId = _configuration["R2_ACCOUNT_ID"];
        var accessKey = _configuration["R2_ACCESS_KEY_ID"];
        var secretKey = _configuration["R2_SECRET_ACCESS_KEY"];
        var bucket = _configuration["R2_BUCKET_NAME"];
        var publicBaseUrl = _configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        if (new[] { accountId, accessKey, secretKey, bucket, publicBaseUrl }.Any(string.IsNullOrWhiteSpace))
            return StatusCode(503, "Property photo storage is not configured on the server.");

        var objectKey = $"property-listings/{uid}/{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var config = new AmazonS3Config
        {
            ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com",
            ForcePathStyle = true,
            AuthenticationRegion = "auto"
        };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var presign = new GetPreSignedUrlRequest
        {
            BucketName = bucket,
            Key = objectKey,
            Verb = HttpVerb.PUT,
            Expires = DateTime.UtcNow.AddMinutes(10),
            ContentType = expectedType
        };
        var uploadUrl = client.GetPreSignedURL(presign);
        var publicUrl = $"{publicBaseUrl}/{objectKey}";
        _db.PropertyMediaUploads.Add(new Sahayak.Backend.Models.PropertyMediaUpload { FirebaseUid = uid, ObjectKey = objectKey, PublicUrl = publicUrl, MediaType = "Photo", CreatedAt = DateTime.UtcNow });
        await _db.SaveChangesAsync();
        return Ok(new { uploadUrl, publicUrl, objectKey, requiredHeaders = new { ContentType = expectedType } });
    }
    [Authorize]
    [HttpPost("property-video/upload-url")]
    public async Task<IActionResult> CreatePropertyVideoUploadUrl([FromBody] PropertyPhotoUploadRequest request)
    {
        var uid = User.FindFirst("user_id")?.Value
            ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var hasSellerRole = _db.MarketplaceUserRoles.Any(x =>
            x.User.FirebaseUid == uid && (x.Role == "Seller" || x.Role == "Agent"));
        if (!hasSellerRole) return Forbid();
        var extension = Path.GetExtension(request.FileName ?? string.Empty);
        if (!string.Equals(extension, ".mp4", StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(request.ContentType, "video/mp4", StringComparison.OrdinalIgnoreCase))
            return BadRequest("Only MP4 property videos are supported.");
        if (request.SizeBytes <= 0 || request.SizeBytes > 100L * 1024 * 1024)
            return BadRequest("Each property video must be 100 MB or smaller.");

        var accountId = _configuration["R2_ACCOUNT_ID"];
        var accessKey = _configuration["R2_ACCESS_KEY_ID"];
        var secretKey = _configuration["R2_SECRET_ACCESS_KEY"];
        var bucket = _configuration["R2_BUCKET_NAME"];
        var publicBaseUrl = _configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        if (new[] { accountId, accessKey, secretKey, bucket, publicBaseUrl }.Any(string.IsNullOrWhiteSpace))
            return StatusCode(503, "Property video storage is not configured on the server.");

        var objectKey = $"property-listing-videos/{uid}/{Guid.NewGuid():N}.mp4";
        var config = new AmazonS3Config { ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com", ForcePathStyle = true, AuthenticationRegion = "auto" };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var uploadUrl = client.GetPreSignedURL(new GetPreSignedUrlRequest {
            BucketName = bucket, Key = objectKey, Verb = HttpVerb.PUT,
            Expires = DateTime.UtcNow.AddMinutes(10), ContentType = "video/mp4"
        });
        var publicUrl = $"{publicBaseUrl}/{objectKey}";
        _db.PropertyMediaUploads.Add(new Sahayak.Backend.Models.PropertyMediaUpload { FirebaseUid = uid, ObjectKey = objectKey, PublicUrl = publicUrl, MediaType = "Video", CreatedAt = DateTime.UtcNow });
        await _db.SaveChangesAsync();
        return Ok(new { uploadUrl, publicUrl, objectKey, requiredHeaders = new { ContentType = "video/mp4" } });
    }

    [Authorize]
    [HttpPost("property-payment-proof/upload-url")]
    public IActionResult CreatePropertyPaymentProofUploadUrl([FromBody] ResortMediaUploadRequest request)
    {
        var uid = User.FindFirst("user_id")?.Value
            ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp"
        };
        var extension = Path.GetExtension(request.FileName ?? string.Empty);
        if (!types.TryGetValue(extension, out var expectedType) ||
            !string.Equals(expectedType, request.ContentType, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Use a JPG, PNG or WebP payment screenshot.");
        if (request.SizeBytes <= 0 || request.SizeBytes > 5 * 1024 * 1024)
            return BadRequest("Payment screenshots must be 5 MB or smaller.");
        var accountId = _configuration["R2_ACCOUNT_ID"];
        var accessKey = _configuration["R2_ACCESS_KEY_ID"];
        var secretKey = _configuration["R2_SECRET_ACCESS_KEY"];
        var bucket = _configuration["R2_BUCKET_NAME"];
        var publicBaseUrl = _configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        if (new[] { accountId, accessKey, secretKey, bucket, publicBaseUrl }.Any(string.IsNullOrWhiteSpace))
            return StatusCode(503, "Payment proof storage is not configured on the server.");
        var objectKey = $"property-payment-proofs/{uid}/{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var config = new AmazonS3Config { ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com", ForcePathStyle = true, AuthenticationRegion = "auto" };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var uploadUrl = client.GetPreSignedURL(new GetPreSignedUrlRequest {
            BucketName = bucket, Key = objectKey, Verb = HttpVerb.PUT,
            Expires = DateTime.UtcNow.AddMinutes(10), ContentType = expectedType
        });
        return Ok(new { uploadUrl, publicUrl = $"{publicBaseUrl}/{objectKey}", objectKey, requiredHeaders = new { ContentType = expectedType } });
    }

    [Authorize]
    [HttpPost("matrimony-profile-photo/upload-url")]
    public IActionResult CreateMatrimonyProfilePhotoUploadUrl([FromBody] ResortMediaUploadRequest request)
    {
        var uid = User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp"
        };
        var extension = Path.GetExtension(request.FileName ?? string.Empty);
        if (!types.TryGetValue(extension, out var expectedType) || !string.Equals(request.ContentType, expectedType, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Use a JPG, PNG or WebP profile photo.");
        if (request.SizeBytes <= 0 || request.SizeBytes > 5 * 1024 * 1024) return BadRequest("Profile photos must be 5 MB or smaller.");
        var accountId = _configuration["R2_ACCOUNT_ID"]; var accessKey = _configuration["R2_ACCESS_KEY_ID"];
        var secretKey = _configuration["R2_SECRET_ACCESS_KEY"]; var bucket = _configuration["R2_BUCKET_NAME"];
        var publicBaseUrl = _configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        if (new[] { accountId, accessKey, secretKey, bucket, publicBaseUrl }.Any(string.IsNullOrWhiteSpace))
            return StatusCode(503, "Profile photo storage is not configured on the server.");
        var objectKey = $"matrimony-profiles/{uid}/{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var config = new AmazonS3Config { ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com", ForcePathStyle = true, AuthenticationRegion = "auto" };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var uploadUrl = client.GetPreSignedURL(new GetPreSignedUrlRequest { BucketName = bucket, Key = objectKey, Verb = HttpVerb.PUT, Expires = DateTime.UtcNow.AddMinutes(10), ContentType = expectedType });
        return Ok(new { uploadUrl, publicUrl = $"{publicBaseUrl}/{objectKey}", requiredHeaders = new { ContentType = expectedType } });
    }

    [Authorize]
    [HttpPost("matrimony-payment-proof/upload-url")]
    public IActionResult CreateMatrimonyPaymentProofUploadUrl([FromBody] ResortMediaUploadRequest request)
    {
        var uid = User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp"
        };
        var extension = Path.GetExtension(request.FileName ?? string.Empty);
        if (!types.TryGetValue(extension, out var expectedType) || !string.Equals(request.ContentType, expectedType, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Use a JPG, PNG or WebP payment screenshot.");
        if (request.SizeBytes <= 0 || request.SizeBytes > 5 * 1024 * 1024) return BadRequest("Payment screenshots must be 5 MB or smaller.");
        var accountId = _configuration["R2_ACCOUNT_ID"]; var accessKey = _configuration["R2_ACCESS_KEY_ID"];
        var secretKey = _configuration["R2_SECRET_ACCESS_KEY"]; var bucket = _configuration["R2_BUCKET_NAME"];
        var publicBaseUrl = _configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        if (new[] { accountId, accessKey, secretKey, bucket, publicBaseUrl }.Any(string.IsNullOrWhiteSpace))
            return StatusCode(503, "Payment proof storage is not configured on the server.");
        var objectKey = $"matrimony-payment-proofs/{uid}/{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var config = new AmazonS3Config { ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com", ForcePathStyle = true, AuthenticationRegion = "auto" };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var uploadUrl = client.GetPreSignedURL(new GetPreSignedUrlRequest { BucketName = bucket, Key = objectKey, Verb = HttpVerb.PUT, Expires = DateTime.UtcNow.AddMinutes(10), ContentType = expectedType });
        return Ok(new { uploadUrl, publicUrl = $"{publicBaseUrl}/{objectKey}", requiredHeaders = new { ContentType = expectedType } });
    }

    [Authorize]
    [HttpPost("resort-media/upload-url")]
    public IActionResult CreateOwnerResortMediaUploadUrl([FromBody] ResortMediaUploadRequest request)
    {
        var uid = User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp"
        };
        var extension = Path.GetExtension(request.FileName ?? string.Empty);
        if (!types.TryGetValue(extension, out var expectedType) || !string.Equals(expectedType, request.ContentType, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Use JPG, PNG or WebP resort photos.");
        if (request.SizeBytes <= 0 || request.SizeBytes > 8 * 1024 * 1024)
            return BadRequest("Each resort photo must be 8 MB or smaller.");
        var accountId = _configuration["R2_ACCOUNT_ID"];
        var accessKey = _configuration["R2_ACCESS_KEY_ID"];
        var secretKey = _configuration["R2_SECRET_ACCESS_KEY"];
        var bucket = _configuration["R2_BUCKET_NAME"];
        var publicBaseUrl = _configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        if (new[] { accountId, accessKey, secretKey, bucket, publicBaseUrl }.Any(string.IsNullOrWhiteSpace))
            return StatusCode(503, "Resort media storage is not configured on the server.");
        var objectKey = $"resort-media/owner-submissions/{uid}/{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var config = new AmazonS3Config { ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com", ForcePathStyle = true, AuthenticationRegion = "auto" };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var uploadUrl = client.GetPreSignedURL(new GetPreSignedUrlRequest {
            BucketName = bucket, Key = objectKey, Verb = HttpVerb.PUT,
            Expires = DateTime.UtcNow.AddMinutes(10), ContentType = expectedType
        });
        return Ok(new { uploadUrl, publicUrl = $"{publicBaseUrl}/{objectKey}", objectKey, requiredHeaders = new { ContentType = expectedType } });
    }

    [Authorize]
    [HttpPost("admin/resort-media/upload-url")]
    public IActionResult CreateAdminResortMediaUploadUrl([FromBody] ResortMediaUploadRequest request)
    {
        if (!User.HasClaim("admin", "true")) return Forbid();
        var contentTypes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png",
            [".webp"] = "image/webp", [".mp4"] = "video/mp4", [".webm"] = "video/webm"
        };
        var extension = Path.GetExtension(request.FileName ?? string.Empty);
        if (!contentTypes.TryGetValue(extension, out var expectedType) ||
            !string.Equals(expectedType, request.ContentType, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Use JPG, PNG or WebP images, or MP4/WebM videos.");
        var maxBytes = expectedType.StartsWith("video/", StringComparison.OrdinalIgnoreCase) ? 100L * 1024 * 1024 : 8L * 1024 * 1024;
        if (request.SizeBytes <= 0 || request.SizeBytes > maxBytes)
            return BadRequest(expectedType.StartsWith("video/", StringComparison.OrdinalIgnoreCase) ? "Each video must be 100 MB or smaller." : "Each image must be 8 MB or smaller.");

        var accountId = _configuration["R2_ACCOUNT_ID"];
        var accessKey = _configuration["R2_ACCESS_KEY_ID"];
        var secretKey = _configuration["R2_SECRET_ACCESS_KEY"];
        var bucket = _configuration["R2_BUCKET_NAME"];
        var publicBaseUrl = _configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        if (new[] { accountId, accessKey, secretKey, bucket, publicBaseUrl }.Any(string.IsNullOrWhiteSpace))
            return StatusCode(503, "Resort media storage is not configured on the server.");

        var objectKey = $"resort-media/{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var config = new AmazonS3Config { ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com", ForcePathStyle = true, AuthenticationRegion = "auto" };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var uploadUrl = client.GetPreSignedURL(new GetPreSignedUrlRequest {
            BucketName = bucket, Key = objectKey, Verb = HttpVerb.PUT,
            Expires = DateTime.UtcNow.AddMinutes(10), ContentType = expectedType
        });
        return Ok(new { uploadUrl, publicUrl = $"{publicBaseUrl}/{objectKey}", objectKey, requiredHeaders = new { ContentType = expectedType } });
    }

    [Authorize]
    [Authorize]
    [HttpPost("admin/places-media/upload-url")]
    public IActionResult CreateAdminPlaceMediaUploadUrl([FromBody] ResortMediaUploadRequest request)
    {
        if (!User.HasClaim("admin", "true")) return Forbid();
        var types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp"
        };
        var extension = Path.GetExtension(request.FileName ?? string.Empty);
        if (!types.TryGetValue(extension, out var expectedType) || !string.Equals(expectedType, request.ContentType, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Use JPG, PNG or WebP place photos.");
        if (request.SizeBytes <= 0 || request.SizeBytes > 8 * 1024 * 1024) return BadRequest("Each place photo must be 8 MB or smaller.");
        var accountId = _configuration["R2_ACCOUNT_ID"];
        var accessKey = _configuration["R2_ACCESS_KEY_ID"];
        var secretKey = _configuration["R2_SECRET_ACCESS_KEY"];
        var bucket = _configuration["R2_BUCKET_NAME"];
        var publicBaseUrl = _configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        if (new[] { accountId, accessKey, secretKey, bucket, publicBaseUrl }.Any(string.IsNullOrWhiteSpace))
            return StatusCode(503, "Place photo storage is not configured on the server.");
        var objectKey = $"famous-places/{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var config = new AmazonS3Config { ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com", ForcePathStyle = true, AuthenticationRegion = "auto" };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var uploadUrl = client.GetPreSignedURL(new GetPreSignedUrlRequest {
            BucketName = bucket, Key = objectKey, Verb = HttpVerb.PUT,
            Expires = DateTime.UtcNow.AddMinutes(10), ContentType = expectedType
        });
        return Ok(new { uploadUrl, publicUrl = $"{publicBaseUrl}/{objectKey}", objectKey, requiredHeaders = new { ContentType = expectedType } });
    }

    [HttpPost("resort-payment-proof/upload-url")]
    public IActionResult CreateResortPaymentProofUploadUrl([FromBody] ResortMediaUploadRequest request)
    {
        var uid = User.FindFirst("user_id")?.Value ?? User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrWhiteSpace(uid)) return Unauthorized();
        var types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp"
        };
        var extension = Path.GetExtension(request.FileName ?? string.Empty);
        if (!types.TryGetValue(extension, out var expectedType) || !string.Equals(expectedType, request.ContentType, StringComparison.OrdinalIgnoreCase))
            return BadRequest("Use a JPG, PNG or WebP payment screenshot.");
        if (request.SizeBytes <= 0 || request.SizeBytes > 5 * 1024 * 1024) return BadRequest("Payment screenshots must be 5 MB or smaller.");
        var accountId = _configuration["R2_ACCOUNT_ID"];
        var accessKey = _configuration["R2_ACCESS_KEY_ID"];
        var secretKey = _configuration["R2_SECRET_ACCESS_KEY"];
        var bucket = _configuration["R2_BUCKET_NAME"];
        var publicBaseUrl = _configuration["R2_PUBLIC_BASE_URL"]?.TrimEnd('/');
        if (new[] { accountId, accessKey, secretKey, bucket, publicBaseUrl }.Any(string.IsNullOrWhiteSpace))
            return StatusCode(503, "Payment screenshot storage is not configured on the server.");
        var objectKey = $"resort-payment-proofs/{uid}/{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
        var config = new AmazonS3Config { ServiceURL = $"https://{accountId}.r2.cloudflarestorage.com", ForcePathStyle = true, AuthenticationRegion = "auto" };
        using var client = new AmazonS3Client(accessKey, secretKey, config);
        var uploadUrl = client.GetPreSignedURL(new GetPreSignedUrlRequest { BucketName = bucket, Key = objectKey, Verb = HttpVerb.PUT, Expires = DateTime.UtcNow.AddMinutes(10), ContentType = expectedType });
        return Ok(new { uploadUrl, publicUrl = $"{publicBaseUrl}/{objectKey}", requiredHeaders = new { ContentType = expectedType } });
    }

}

public class PropertyPhotoUploadRequest
{
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
}

public class ResortMediaUploadRequest
{
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
}
