using System.Security.Claims;
using System.Runtime.ExceptionServices;
using System.Text.Json;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Services;

namespace Sahayak.Backend.Middleware;

/// <summary>
/// Sends concise, human-readable activity alerts without exposing raw routes or request payloads.
/// </summary>
public sealed class TelegramBackendActivityMiddleware
{
    private readonly RequestDelegate _next;
    private static readonly TimeZoneInfo IndiaTimeZone = CreateIndiaTimeZone();

    public TelegramBackendActivityMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context, IAdminNotifier notifier, SahayakContext db)
    {
        // Preserve small JSON request bodies so guest-submitted contact details can be
        // used for admin alerts after the endpoint has consumed the body. Never log
        // the raw payload; only an explicit allow-list of identity/location fields is read.
        var canReadSubmittedDetails =
            context.Request.ContentType?.Contains("application/json", StringComparison.OrdinalIgnoreCase) == true &&
            context.Request.ContentLength is > 0 and <= 65536;
        if (canReadSubmittedDetails) context.Request.EnableBuffering();

        Exception? failure = null;
        try { await _next(context); }
        catch (Exception ex) { failure = ex; }

        var submitted = canReadSubmittedDetails
            ? await ReadSubmittedDetailsAsync(context.Request)
            : new SubmittedIdentity(null, null, null);

        var path = context.Request.Path;
        if (path.StartsWithSegments("/api") && !path.StartsWithSegments("/api/auth-events/login"))
        {
            var method = context.Request.Method;
            var isMutation = HttpMethods.IsPost(method) || HttpMethods.IsPut(method) ||
                             HttpMethods.IsPatch(method) || HttpMethods.IsDelete(method);
            var status = failure == null ? context.Response.StatusCode : StatusCodes.Status500InternalServerError;
            var succeeded = failure == null && status >= 200 && status < 300;
            var importantFailure = status == 401 || status == 403 || status >= 500;

            if ((isMutation && (succeeded || importantFailure)) || (!isMutation && importantFailure))
            {
                try
                {
                    var uid = context.User.FindFirst("user_id")?.Value ??
                              context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                    var displayName = context.User.FindFirst(ClaimTypes.Name)?.Value ??
                                      context.User.FindFirst("name")?.Value;
                    var mobile = context.User.FindFirst("phone_number")?.Value ??
                                 context.User.FindFirst("phone")?.Value;
                    var actorRole = context.User.HasClaim("admin", "true") ? "Admin" :
                        context.User.Identity?.IsAuthenticated == true ? "User" : "Guest";
                    string? location = null;

                    if (!string.IsNullOrWhiteSpace(uid))
                    {
                        var profile = await db.MarketplaceUsers.AsNoTracking()
                            .Include(x => x.Roles)
                            .SingleOrDefaultAsync(x => x.FirebaseUid == uid);
                        if (profile != null)
                        {
                            if (!string.IsNullOrWhiteSpace(profile.DisplayName)) displayName = profile.DisplayName;
                            if (!string.IsNullOrWhiteSpace(profile.Phone)) mobile = profile.Phone;
                            if (actorRole == "User" && profile.Roles.Count > 0)
                                actorRole = string.Join(" / ", profile.Roles.Select(x => x.Role).Distinct());
                            location = ReadSavedLocation(profile.SavedAddressJson);
                        }
                    }

                    // Firebase phone sign-in does not always provide a display name.
                    // For guest forms, use only explicitly named identity fields from the
                    // JSON body as a fallback; never inspect or forward OTP/password fields.
                    displayName ??= submitted.Name;
                    mobile ??= submitted.Mobile;
                    location ??= submitted.Location;

                    var action = DescribeAction(path, method);
                    var indiaTime = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, IndiaTimeZone);
                    var routeId = context.Request.RouteValues.TryGetValue("id", out var idValue)
                        ? Convert.ToString(idValue) : null;
                    var details = $"User: {Safe(displayName, "Not available")} ({actorRole})\n" +
                                  $"Mobile: {Safe(mobile, "Not available")}\n" +
                                  $"Action: {action}\n" +
                                  $"Time: {indiaTime:dd MMM yyyy, h:mm tt} IST\n" +
                                  $"Location: {Safe(location, "Not available")}\n" +
                                  $"Status: {(succeeded ? "Successful" : "Failed")}" +
                                  (routeId is not null ? $"\nRecord: #{(routeId.Length > 40 ? routeId[..40] : routeId)}" : "") +
                                  (succeeded ? "" : $"\nReason: {FailureReason(failure, status)}");

                    await notifier.SendAsync(
                        succeeded ? "Saha-yak activity" : "Saha-yak activity failed",
                        details,
                        routeId);
                }
                catch
                {
                    // Telegram/database enrichment failures must never change the API response.
                }
            }
        }

        if (failure != null) ExceptionDispatchInfo.Capture(failure).Throw();
    }

    private static string DescribeAction(PathString path, string method)
    {
        var value = path.Value?.ToLowerInvariant() ?? "";
        if (value.Contains("/visitor-checkins")) return "Checked in as a website visitor";
        if (value.Contains("/resort-bookings") && value.Contains("/admin/") && value.EndsWith("/payment")) return "Reviewed stay booking payment";
        if (value.Contains("/resort-bookings") && value.EndsWith("/payment")) return "Submitted stay booking payment";
        if (value.Contains("/resort-bookings") && method == "POST") return "Submitted a stay booking";
        if (value.Contains("/resorts/enquiries")) return method == "POST" ? "Submitted a stay enquiry" : "Updated a stay enquiry";
        if (value.Contains("/events/enquiries")) return method == "POST" ? "Submitted an event enquiry" : "Updated an event enquiry";
        if (value.Contains("/properties") && value.Contains("/enquiries")) return "Submitted a property enquiry";
        if (value.Contains("/properties") && value.Contains("/visits")) return "Requested a property visit";
        if (value.Contains("/properties") && value.Contains("/moderation")) return "Reviewed a property listing";
        if (value.Contains("/properties") && method == "POST") return "Submitted a property listing";
        if (value.Contains("/providers") && value.Contains("/moderation")) return "Updated a provider account";
        if (value.Contains("/sellers") && value.Contains("/moderation")) return "Updated a seller account";
        if (value.Contains("/auth-events/login")) return "Signed in";
        if (method == "DELETE") return "Deleted a Saha-yak record";
        if (method == "PUT" || method == "PATCH") return "Updated Saha-yak information";
        if (method == "POST") return "Submitted a Saha-yak request";
        return "Performed a Saha-yak action";
    }

    private sealed record SubmittedIdentity(string? Name, string? Mobile, string? Location);

    private static async Task<SubmittedIdentity> ReadSubmittedDetailsAsync(HttpRequest request)
    {
        try
        {
            if (request.Body.CanSeek) request.Body.Position = 0;
            using var reader = new StreamReader(request.Body, Encoding.UTF8, true, 1024, true);
            var body = await reader.ReadToEndAsync();
            if (request.Body.CanSeek) request.Body.Position = 0;
            if (string.IsNullOrWhiteSpace(body)) return new SubmittedIdentity(null, null, null);

            using var document = JsonDocument.Parse(body);
            var root = document.RootElement;
            var name = FindSubmittedValue(root, "fullName", "customerName", "contactName", "visitorName", "displayName", "name");
            var mobile = FindSubmittedValue(root, "mobileNumber", "phoneNumber", "contactNumber", "mobile", "phone");
            var location = FindSubmittedValue(root, "formattedAddress", "location", "address", "locality", "area", "city", "district", "village", "town");
            return new SubmittedIdentity(name, mobile, location);
        }
        catch
        {
            if (request.Body.CanSeek) request.Body.Position = 0;
            return new SubmittedIdentity(null, null, null);
        }
    }

    private static string? FindSubmittedValue(JsonElement element, params string[] allowedNames)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            foreach (var property in element.EnumerateObject())
            {
                if (allowedNames.Contains(property.Name, StringComparer.OrdinalIgnoreCase))
                {
                    if (property.Value.ValueKind == JsonValueKind.String)
                    {
                        var value = property.Value.GetString();
                        if (!string.IsNullOrWhiteSpace(value)) return Safe(value, "");
                    }
                    if (property.Value.ValueKind == JsonValueKind.Object)
                    {
                        var nested = FindSubmittedValue(property.Value, "formattedAddress", "address", "locality", "area", "city", "district", "village", "town");
                        if (!string.IsNullOrWhiteSpace(nested)) return nested;
                    }
                }
            }

            foreach (var property in element.EnumerateObject())
            {
                var nested = FindSubmittedValue(property.Value, allowedNames);
                if (!string.IsNullOrWhiteSpace(nested)) return nested;
            }
        }
        else if (element.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in element.EnumerateArray())
            {
                var nested = FindSubmittedValue(item, allowedNames);
                if (!string.IsNullOrWhiteSpace(nested)) return nested;
            }
        }

        return null;
    }

    private static string? ReadSavedLocation(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            var locality = Read(root, "Neighbourhood") ?? Read(root, "Suburb") ?? Read(root, "Road");
            var city = Read(root, "City");
            var state = Read(root, "State");
            var result = string.Join(", ", new[] { locality, city, state }.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct());
            return string.IsNullOrWhiteSpace(result) ? null : result;
        }
        catch { return null; }
    }

    private static string? Read(JsonElement root, string name) =>
        root.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    private static string FailureReason(Exception? failure, int status)
    {
        if (failure != null || status >= 500) return "The request could not be completed due to a server error.";
        if (status == 401) return "Sign-in is required.";
        if (status == 403) return "This account is not permitted to perform this action.";
        return "The request could not be completed. Please check the application for details.";
    }

    private static string Safe(string? value, string fallback) =>
        string.IsNullOrWhiteSpace(value) ? fallback : value.Replace("\\n", " ").Replace("\\r", " ").Trim();

    private static TimeZoneInfo CreateIndiaTimeZone()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById("Asia/Kolkata"); }
        catch { return TimeZoneInfo.FindSystemTimeZoneById("India Standard Time"); }
    }
}