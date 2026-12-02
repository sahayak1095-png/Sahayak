# Saha-yak 2Factor SMS OTP backend setup

## Flow

1. The frontend posts a mobile number to `POST /api/auth/otp/send`.
2. The backend requests an auto-generated SMS OTP from the Classic 2Factor API and stores the provider session ID in PostgreSQL.
3. The frontend posts the same mobile number and entered code to `POST /api/auth/otp/verify`.
4. The backend asks 2Factor to verify the code, resolves the existing Firebase UID from the marketplace profile (or existing Firebase phone identity), and returns a Firebase custom token.
5. The frontend signs in with Firebase `signInWithCustomToken`. Existing marketplace roles and profiles remain keyed to the same Firebase UID.

## Render backend environment variables

Set these as backend-only secrets on the Render service:

- `TWO_FACTOR_API_KEY`: regenerated Classic 2Factor API key. Never put this in Vite/Vercel variables or source control.
- `FIREBASE_PROJECT_ID`: `sahayak-app-77d5f` (already used by Firebase ID-token validation).
- `FIREBASE_SERVICE_ACCOUNT_JSON`: complete Firebase service-account JSON for the same Firebase project. Keep it private; do not commit it or paste it into chat.

The service-account JSON is used only by the backend Firebase Admin SDK to issue custom tokens. Do not use a service-account key from a different Firebase project.

## Endpoints

### Send
`POST /api/auth/otp/send`

Request:
```json
{ "phoneNumber": "8884721366" }
```

Success:
```json
{ "message": "OTP sent successfully." }
```

### Verify
`POST /api/auth/otp/verify`

Request:
```json
{ "phoneNumber": "8884721366", "otp": "123456" }
```

Success:
```json
{ "customToken": "<Firebase custom token>", "uid": "<existing-or-new Firebase UID>", "phoneNumber": "+918884721366" }
```

The frontend must pass `customToken` to Firebase `signInWithCustomToken` and then use the resulting Firebase ID token for existing API calls. This backend PR intentionally does not change the frontend OTP client.

## Safeguards

- India mobile numbers are normalized to E.164 (+91).
- 30-second resend cooldown per phone number.
- OTP challenge expires after 5 minutes.
- Maximum five verification attempts.
- Provider session IDs remain server-side in PostgreSQL; OTP values are never stored.
- OTP endpoints are rate-limited by client IP.
- Existing marketplace Firebase UIDs are reused. A conflicting phone-to-UID mapping fails closed and does not overwrite an account.

## Provider/template prerequisite

This implementation uses the Classic API:
- Send: `GET https://2factor.in/API/V1/{api_key}/SMS/{phone}/AUTOGEN`
- Verify: `GET https://2factor.in/API/V1/{api_key}/SMS/VERIFY/{session_id}/{otp}`

The 2Factor dashboard currently showed zero approved OTP templates. Confirm with 2Factor that Classic AUTOGEN OTP is enabled for this account and that any required DLT/template approval is complete before live SMS testing. Do not test repeatedly against a paid balance.

## Deployment status

Code only. Do not deploy or change Render/Vercel settings until explicitly approved.
