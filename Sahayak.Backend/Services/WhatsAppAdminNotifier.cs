using System.Net.Http.Json;

namespace Sahayak.Backend.Services;

public interface IAdminNotifier
{
    Task SendAsync(string title, string message, string? referenceId = null);
}

/// <summary>
/// Sends admin alerts to the configured Telegram bot. Missing credentials or
/// delivery failures never affect customer bookings, enquiries, or payments.
/// </summary>
public sealed class TelegramAdminNotifier(HttpClient http, IConfiguration configuration, ILogger<TelegramAdminNotifier> logger) : IAdminNotifier
{
    public async Task SendAsync(string title, string message, string? referenceId = null)
    {
        var token = configuration["Telegram:BotToken"] ?? Environment.GetEnvironmentVariable("TELEGRAM_BOT_TOKEN");
        var chatId = configuration["Telegram:ChatId"] ?? Environment.GetEnvironmentVariable("TELEGRAM_CHAT_ID");
        if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(chatId))
        {
            logger.LogInformation("Telegram admin alerts are disabled until TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are configured.");
            return;
        }

        var text = $"🔔 Saha-yak Admin Alert\n\n{Limit(title, 120)}\n{Limit(message, 2500)}\nReference: {Limit(referenceId ?? "—", 80)}";
        try
        {
            var endpoint = $"https://api.telegram.org/bot{Uri.EscapeDataString(token)}/sendMessage";
            using var response = await http.PostAsJsonAsync(endpoint, new
            {
                chat_id = chatId,
                text,
                disable_web_page_preview = true
            });
            if (!response.IsSuccessStatusCode)
            {
                var detail = await response.Content.ReadAsStringAsync();
                logger.LogWarning("Telegram notification delivery failed ({StatusCode}): {Detail}", (int)response.StatusCode, Limit(detail, 700));
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Telegram admin notification could not be delivered.");
        }
    }

    private static string Limit(string value, int max) => value.Length <= max ? value : value[..max];
}
