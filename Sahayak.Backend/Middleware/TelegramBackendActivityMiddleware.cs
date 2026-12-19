using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;
using Sahayak.Backend.Services;

namespace Sahayak.Backend.Middleware;

/// <summary>
/// Sends concise, human-readable activity alerts. It deliberately avoids exposing
/// raw HTTP routes, request bodies, credentials, or other sensitive payload data.
/// </summary>
public sealed class TelegramBackendActivityMiddleware
{
    private readonly RequestDelegate _next;
    private static readonly TimeZoneInfo IndiaTimeZone = CreateIndiaTimeZone();

    public TelegramBackendActivityMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context, IAdminNotifier notifier, SahayakContext db)
    {
        Exception? failure = null;
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            failure = ex;
            throw;
        }
        finally
        {
            if (!context.Request.Path.StartsWithSegments("/api") ||
                context.Request.Path.StartsWithSegments("/api/auth-events/login"))
                return;

            var method = context.Request.Method;
            var isMutation = HttpMethods.IsPost(method) || HttpMethods.IsPut(method) ||
                             HttpMethods.IsPatch(method) || HttpMethods.IsDelete(method);
            var status = failure == null ? context.Response.StatusCode : StatusCodes.Status500InternalServerError;
            var succeeded = failure == null && status >= 200 && status < 300;
            var importantFailure = status == 401 || status == 403 || status >= 500;
            if ((!isMutation && !importantFailure) || (isMutation && !succeeded && !importantFailure))
                return;

            try
            {
                var uid = context.User.FindFirst("user_id")?.Value ??
                          context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
                var claimPhone = context.User.FindFirst("phone_number")?.Value;
                var claimName = context.User.FindFirst(ClaimTypes.Name)?.Value ??
                                context.User.FindFirst("name")?.Value;
                var actorRole = context.User.HasClaim("admin", "true") ? "Admin" :
                    context.User.Identity?.IsAuthenticated == true ? "User" : "Guest";

                string? displayName = claimName;
                string? mobile = claimPhone;
                string? location = null;
                if (!string.IsNullOrWhiteSpace(uid))
                {
                    var profile = await db.MarketplaceUsers.AsNoTracking()
                        .Include(x => x.Roles)
                        .SingleOrDefaultAsync(x => x.FirebaseUid == uid);
                    if (profile != null)
                    {
                        displayName = string.IsNullOrWhiteSpace(profile.DisplayName) ? displayName : profile.DisplayName;
                        mobile = string.IsNullOrWhiteSpace(profile.Phone) ? mobile : profile.Phone;
                        if (actorRole == "User" && profile.Roles.Count > 0)
                            actorRole = string.Join(" / ", profile.Roles.Select(x => x.Role).Distinct());
                        location = ReadSavedLocation(profile.SavedAddressJson);
                    }
                }

                var action = DescribeAction(context.Request.Path, method);
                var indiaTime = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, IndiaTimeZone);
                var routeId = context.Request.RouteValues.TryGetValue("id", out var idValue)
                    ? Convert.ToString(idValue) : null;
                var details = $"User: {Safe(displayName, "Not available")} ({actorRole})\n" +
                              $"Mobile: {Safe(mobile, "Not available")}\n" +
                              $"Action: {action}\n" +
                              $"Time: {indiaTime:dd MMM yyyy, h:mm tt} IST\n" +
                              $"Location: {Safe(location, "Not available")}\n" +
                              $"Status: {(succeeded ? "Successful" : "Failed")}" +
                              (routeId is not null ? $"\nRecord: #{Safe(routeId, 40)}" : "") +
                              (succeeded ? "" : $"\nReason: {FailureReason(context, failure, status)}");

                await notifier.SendAsync(
                    succeeded ? "Saha-yak activity" : "Saha-yak activity failed",
                    details,
                    routeId);
            }
            catch
            {
                // Notification failures must never change the result of the user's request.
            }
        }
    }

    private static string DescribeAction(PathString path, string method)
    {
        var value = path.Value?.ToLowerInvariant() ?? "";
        if (value.Contains("/resort-bookings") && value.EndsWith("/payment")) return "Submitted stay booking payment";
        if (value.Contains("/resort-bookings") && value.Contains("/admin/") && value.EndsWith("/payment")) return "Updated stay payment verification";
        if (value.Contains("/resort-bookings") && method == "POST") return "Submitted a stay booking";
        if (value.Contains("/resorts/enquiries")) return method == "POST" ? "Submitted a stay enquiry" : "Updated a stay enquiry";
        if (value.Contains("/events/enquiries")) return method == "POST" ? "Submitted an event enquiry" : "Updated an event enquiry";
        if (value.Contains("/properties") && value.Contains("/enquiries")) return "Submitted a property enquiry";
        if (value.Contains("/properties") && value.Contains("/visits")) return "Requested a property visit";
        if (value.Contains("/properties") && method == "POST") return "Submitted a property listing";
        if (value.Contains("/properties") && value.Contains("/moderation")) return "Reviewed a property listing";
        if (value.Contains("/providers") && value.Contains("/moderation")) return "Updated a provider account";
        if (value.Contains("/sellers") && value.Contains("/moderation")) return "Updated a seller account";
        if (value.Contains("/auth-events/login")) return "Signed in";
        if (value.Contains("/marketplace/users") && method == "POST") return "Created or updated a user profile";
        if (method == "DELETE") return "Deleted a Saha-yak record";
        if (method == "PUT" || method == "PATCH") return "Updated Saha-yak information";
        if (method == "POST") return "Submitted a Saha-yak request";
        return "Performed a Saha-yak action";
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
            var parts = new[] { locality, city, state }.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct();
            var result = string.Join(", ", parts);
            return string.IsNullOrWhiteSpace(result) ? null : result;
        }
        catch { return null; }
    }

    private static string? Read(JsonElement root, string name) =>
        root.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() : null;

    private static string FailureReason(HttpContext context, Exception? failure, int status)
    {
        if (failure != null) return "The request could not be completed due to a server error.";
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