using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace Sahayak.Backend.Services;

public interface IWhatsAppAdminNotifier
{
    Task SendAsync(string title, string message, string? referenceId = null);
}

/// <summary>
/// Sends approved WhatsApp template notifications through Meta Cloud API.
/// Missing credentials intentionally disable delivery without affecting customer actions.
/// </summary>
public sealed class WhatsAppAdminNotifier(HttpClient http, IConfiguration configuration, ILogger<WhatsAppAdminNotifier> logger) : IWhatsAppAdminNotifier
{
    public async Task SendAsync(string title, string message, string? referenceId = null)
    {
        var token = configuration["WhatsApp:AccessToken"] ?? Environment.GetEnvironmentVariable("WHATSAPP_ACCESS_TOKEN");
        var phoneNumberId = configuration["WhatsApp:PhoneNumberId"] ?? Environment.GetEnvironmentVariable("WHATSAPP_PHONE_NUMBER_ID");
        var recipient = configuration["WhatsApp:AdminNumber"] ?? Environment.GetEnvironmentVariable("ADMIN_WHATSAPP_NUMBER") ?? "918884721366";
        var template = configuration["WhatsApp:TemplateName"] ?? Environment.GetEnvironmentVariable("WHATSAPP_TEMPLATE_NAME") ?? "sahayak_admin_alert";
        var language = configuration["WhatsApp:TemplateLanguage"] ?? Environment.GetEnvironmentVariable("WHATSAPP_TEMPLATE_LANGUAGE") ?? "en";
        if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(phoneNumberId) || string.IsNullOrWhiteSpace(recipient))
        {
            logger.LogInformation("WhatsApp admin alerts are disabled until Meta Cloud API credentials are configured.");
            return;
        }

        var to = new string(recipient.Where(char.IsDigit).ToArray());
        if (to.Length < 10) { logger.LogWarning("WhatsApp admin recipient is not a valid international number."); return; }
        var endpoint = $"https://graph.facebook.com/v22.0/{Uri.EscapeDataString(phoneNumberId)}/messages";
        using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Content = JsonContent.Create(new
        {
            messaging_product = "whatsapp",
            recipient_type = "individual",
            to,
            type = "template",
            template = new
            {
                name = template,
                language = new { code = language },
                components = new[]
                {
                    new {
                        type = "body",
                        parameters = new object[]
                        {
                            new { type = "text", text = Limit(title, 120) },
                            new { type = "text", text = Limit(message, 900) },
                            new { type = "text", text = Limit(referenceId ?? "—", 40) }
                        }
                    }
                }
            }
        });

        try
        {
            using var response = await http.SendAsync(request);
            if (!response.IsSuccessStatusCode)
            {
                var detail = await response.Content.ReadAsStringAsync();
                logger.LogWarning("WhatsApp notification delivery failed ({StatusCode}): {Detail}", (int)response.StatusCode, Limit(detail, 700));
            }
        }
        catch (Exception ex)
        {
            // Messaging outages must never roll back a booking, enquiry, or payment submission.
            logger.LogWarning(ex, "WhatsApp admin notification could not be delivered.");
        }
    }

    private static string Limit(string value, int max) => value.Length <= max ? value : value[..max];
}
