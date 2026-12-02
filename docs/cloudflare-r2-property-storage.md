# Saha-yak property photo storage (Cloudflare R2)

Saha-yak uploads property photos directly from the browser to Cloudflare R2 using short-lived, server-generated S3 presigned PUT URLs. Firebase Phone Authentication remains unchanged; Firebase Storage is not required.

## Current temporary setup (no DNS changes)

The Saha-yak bucket is `sahayak-property-photos`. For temporary testing, use the bucket's public `r2.dev` URL as `R2_PUBLIC_BASE_URL`:

```text
https://pub-6736914fc51e4570bb024b376a56089f.r2.dev
```

This avoids changing GoDaddy nameservers or moving DNS to Cloudflare. Cloudflare's `r2.dev` endpoint is rate-limited and intended for development/testing, not production. When ready for production, connect a custom domain to R2; that can be done after the domain's DNS setup is planned safely.

## Cloudflare setup

1. Create a **Standard** bucket named `sahayak-property-photos` (already created).
2. In the bucket settings, enable public development access via the `r2.dev` subdomain (the user has supplied the generated URL above).
3. Create an R2 API token with **Object Read & Write** permission, scoped to this bucket only. Store the Access Key ID and Secret Access Key directly as Render secrets. Never put either credential in GitHub, Vercel, frontend code, or chat.
4. Configure bucket CORS with the JSON below. Include any additional exact preview origins used by your team.

```json
[
  {
    "AllowedOrigins": [
      "https://saha-yak.in",
      "https://www.saha-yak.in",
      "https://sahayak-fronend.vercel.app",
      "http://localhost:5173"
    ],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

## Render backend environment

Add these variables to the existing Saha-yak backend service. Do not add the credentials to Vercel or the frontend. The environment values are intentionally not committed to the repository.

| Variable | Value |
| --- | --- |
| `R2_ACCOUNT_ID` | Cloudflare account ID that owns the R2 bucket |
| `R2_ACCESS_KEY_ID` | R2 token Access Key ID |
| `R2_SECRET_ACCESS_KEY` | R2 token Secret Access Key |
| `R2_BUCKET_NAME` | `sahayak-property-photos` |
| `R2_PUBLIC_BASE_URL` | `https://pub-6736914fc51e4570bb024b376a56089f.r2.dev` |

The backend constructs an upload URL for a unique object path under `property-listings/{firebaseUid}/`, checks the caller's Firebase identity and Seller/Agent role, and signs the permitted MIME type. The signed URL expires after 10 minutes. The browser sends the file directly to R2; the API credentials never reach the browser.

## Limits and cost

The UI and API allow JPG, PNG and WebP images up to 8 MB each, with at most 8 images per listing. R2 has a free monthly allowance, but usage above it is billed. The `r2.dev` public development endpoint is rate-limited; use a custom domain for production.

- [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [R2 S3 API setup](https://developers.cloudflare.com/r2/get-started/s3/)
- [R2 CORS configuration](https://developers.cloudflare.com/r2/buckets/cors/)
- [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)

## Pre-deployment checklist (deployment intentionally not performed)

- [x] Create bucket and enable its public `r2.dev` development URL.
- [ ] Apply the bucket CORS policy above.
- [ ] Set the five Render environment variables (credentials entered directly in Render).
- [ ] Verify the account ID and token are scoped to the bucket.
- [ ] Run backend/frontend validation and test a seller upload.
- [ ] Obtain explicit approval before merging or deploying.
