using System.Text.Json;

namespace Sahayak.Backend.Services;

public sealed class TwoFactorOtpService(HttpClient httpClient, IConfiguration configuration)
{
    private const string ApiBase = "https://2factor.in/API/V1";
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

    public async Task<string> SendSmsOtpAsync(string e164PhoneNumber, CancellationToken cancellationToken)
    {
        var apiKey = GetApiKey();
        var url = $"{ApiBase}/{Uri.EscapeDataString(apiKey)}/SMS/{Uri.EscapeDataString(e164PhoneNumber)}/AUTOGEN";
        using var response = await httpClient.GetAsync(url, cancellationToken);
        var payload = await response.Content.ReadAsStringAsync(cancellationToken);
        var result = JsonSerializer.Deserialize<TwoFactorResponse>(payload, JsonOptions);

        if (!response.IsSuccessStatusCode || !string.Equals(result?.Status, "Success", StringComparison.OrdinalIgnoreCase) ||
            string.IsNullOrWhiteSpace(result.Details))
            throw new TwoFactorProviderException("The OTP provider could not send the SMS.");

        return result.Details;
    }

    public async Task<bool> VerifySmsOtpAsync(string sessionId, string otp, CancellationToken cancellationToken)
    {
        var apiKey = GetApiKey();
        var url = $"{ApiBase}/{Uri.EscapeDataString(apiKey)}/SMS/VERIFY/{Uri.EscapeDataString(sessionId)}/{Uri.EscapeDataString(otp)}";
        using var response = await httpClient.GetAsync(url, cancellationToken);
        var payload = await response.Content.ReadAsStringAsync(cancellationToken);
        var result = JsonSerializer.Deserialize<TwoFactorResponse>(payload, JsonOptions);

        return response.IsSuccessStatusCode &&
            string.Equals(result?.Status, "Success", StringComparison.OrdinalIgnoreCase) &&
            string.Equals(result?.Details, "OTP Matched", StringComparison.OrdinalIgnoreCase);
    }

    private string GetApiKey()
    {
        var apiKey = configuration["TWO_FACTOR_API_KEY"] ?? Environment.GetEnvironmentVariable("TWO_FACTOR_API_KEY");
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("TWO_FACTOR_API_KEY is not configured.");
        return apiKey.Trim();
    }

    private sealed class TwoFactorResponse
    {
        public string? Status { get; set; }
        public string? Details { get; set; }
    }
}

public sealed class TwoFactorProviderException(string message) : Exception(message);
