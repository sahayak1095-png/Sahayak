using Sahayak.Backend.Services;

namespace Sahayak.Backend.Middleware;

/// <summary>
/// Central notification policy for backend mutations and important failures.
/// Register once in Program.cs so newly added controllers are covered too.
/// </summary>
public sealed class TelegramBackendActivityMiddleware
{
    private readonly RequestDelegate _next;

    public TelegramBackendActivityMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context, IAdminNotifier notifier)
    {
        await _next(context);

        if (!context.Request.Path.StartsWithSegments("/api"))
            return;

        // The login endpoint sends its own dedicated event; do not send a second
        // generic mutation alert for the same successful login.
        if (context.Request.Path.StartsWithSegments("/api/auth-events/login"))
            return;

        var method = context.Request.Method;
        var isMutation = HttpMethods.IsPost(method) || HttpMethods.IsPut(method) ||
                         HttpMethods.IsPatch(method) || HttpMethods.IsDelete(method);
        var status = context.Response.StatusCode;
        var succeeded = status >= StatusCodes.Status200OK && status < StatusCodes.Status300MultipleChoices;
        var importantFailure = status == StatusCodes.Status401Unauthorized ||
                               status == StatusCodes.Status403Forbidden ||
                               status >= StatusCodes.Status500InternalServerError;

        // Ignore reads, expected validation errors, and normal polling.
        if ((!isMutation && !importantFailure) || (isMutation && !succeeded && !importantFailure))
            return;

        var uid = context.User.FindFirst("user_id")?.Value ??
                  context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        var phone = context.User.FindFirst("phone_number")?.Value;
        var actor = context.User.HasClaim("admin", "true") ? "Admin" :
                    context.User.Identity?.IsAuthenticated == true ? "Authenticated user" : "Anonymous";
        var digits = new string((phone ?? string.Empty).Where(char.IsDigit).ToArray());
        var phoneLabel = digits.Length == 0 ? string.Empty : $" | Mobile: ***{digits[^Math.Min(4, digits.Length)..]}";
        var outcome = succeeded ? "Succeeded" : "Failed";
        var action = $"{method} {context.Request.Path}";
        var details = $"{outcome} | Actor: {actor}{phoneLabel} | HTTP {status} | UTC: {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss}";
        var reference = string.IsNullOrWhiteSpace(uid) ? null : uid[..Math.Min(uid.Length, 80)];

        await notifier.SendAsync(
            succeeded ? "Backend action completed" : "Backend action/security failure",
            $"{action}\n{details}",
            reference);
    }
}