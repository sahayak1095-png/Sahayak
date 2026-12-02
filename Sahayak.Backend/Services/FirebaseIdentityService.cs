using FirebaseAdmin;
using FirebaseAdmin.Auth;
using Google.Apis.Auth.OAuth2;
using Microsoft.EntityFrameworkCore;
using Sahayak.Backend.Data;

namespace Sahayak.Backend.Services;

public sealed class FirebaseIdentityService
{
    private readonly SahayakContext _db;
    private readonly FirebaseAuth _auth;
    private readonly ILogger<FirebaseIdentityService> _logger;

    public FirebaseIdentityService(SahayakContext db, IConfiguration configuration, ILogger<FirebaseIdentityService> logger)
    {
        _db = db;
        _logger = logger;
        var projectId = configuration["Firebase:ProjectId"] ?? Environment.GetEnvironmentVariable("FIREBASE_PROJECT_ID");
        var serviceAccountJson = Environment.GetEnvironmentVariable("FIREBASE_SERVICE_ACCOUNT_JSON");

        if (string.IsNullOrWhiteSpace(projectId) || string.IsNullOrWhiteSpace(serviceAccountJson))
            throw new InvalidOperationException("Firebase Admin credentials are not configured.");

        var app = FirebaseApp.GetApps().FirstOrDefault(existing => existing.Name == "SahayakOtp") ?? FirebaseApp.Create(new AppOptions
        {
            Credential = GoogleCredential.FromJson(serviceAccountJson),
            ProjectId = projectId
        }, "SahayakOtp");
        _auth = FirebaseAuth.GetAuth(app);
    }

    public async Task<(string Uid, string CustomToken)> CreateCustomTokenForPhoneAsync(string e164PhoneNumber, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var localPhone = e164PhoneNumber.StartsWith("+91", StringComparison.Ordinal) ? e164PhoneNumber[3..] : e164PhoneNumber;
        var marketplaceUsers = await _db.MarketplaceUsers.AsNoTracking()
            .Select(user => new { user.FirebaseUid, user.Phone }).ToListAsync(cancellationToken);
        var matchingUsers = marketplaceUsers
            .Where(user => NormalizeStoredPhone(user.Phone) == e164PhoneNumber)
            .Select(user => user.FirebaseUid)
            .Distinct(StringComparer.Ordinal)
            .ToList();

        if (matchingUsers.Count > 1)
            throw new InvalidOperationException("More than one marketplace profile matches this phone number. Support intervention is required.");

        var marketplaceUid = matchingUsers.SingleOrDefault();
        UserRecord? firebaseUser = null;

        try
        {
            firebaseUser = await _auth.GetUserByPhoneNumberAsync(e164PhoneNumber, cancellationToken);
        }
        catch (FirebaseAuthException ex) when (ex.AuthErrorCode == AuthErrorCode.UserNotFound)
        {
            // A new Firebase identity may be created after OTP verification.
        }

        string uid;
        if (!string.IsNullOrWhiteSpace(marketplaceUid))
        {
            uid = marketplaceUid;
            if (firebaseUser != null && !string.Equals(firebaseUser.Uid, uid, StringComparison.Ordinal))
                throw new InvalidOperationException("The phone number is linked to a different Firebase account. No account was changed.");

            try
            {
                var existingUidUser = await _auth.GetUserAsync(uid, cancellationToken);
                if (!string.Equals(existingUidUser.PhoneNumber, e164PhoneNumber, StringComparison.Ordinal))
                    await _auth.UpdateUserAsync(new UserRecordArgs { Uid = uid, PhoneNumber = e164PhoneNumber }, cancellationToken);
            }
            catch (FirebaseAuthException ex) when (ex.AuthErrorCode == AuthErrorCode.UserNotFound)
            {
                await _auth.CreateUserAsync(new UserRecordArgs { Uid = uid, PhoneNumber = e164PhoneNumber }, cancellationToken);
            }
        }
        else if (firebaseUser != null)
        {
            uid = firebaseUser.Uid;
        }
        else
        {
            var created = await _auth.CreateUserAsync(new UserRecordArgs { PhoneNumber = e164PhoneNumber }, cancellationToken);
            uid = created.Uid;
        }

        var customToken = await _auth.CreateCustomTokenAsync(uid, cancellationToken);
        _logger.LogInformation("Issued Firebase custom token for verified phone identity {FirebaseUid}.", uid);
        return (uid, customToken);
    }

    private static string NormalizeStoredPhone(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone)) return string.Empty;
        var digits = new string(phone.Where(char.IsDigit).ToArray());
        if (digits.Length == 10) return "+91" + digits;
        if (digits.Length == 12 && digits.StartsWith("91", StringComparison.Ordinal)) return "+" + digits;
        if (digits.Length == 11 && digits.StartsWith("0", StringComparison.Ordinal)) return "+91" + digits[1..];
        return phone.StartsWith("+", StringComparison.Ordinal) ? "+" + digits : string.Empty;
    }
}
