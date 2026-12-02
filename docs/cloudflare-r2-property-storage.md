# Saha-yak property photo storage (Cloudflare R2)

Saha-yak uploads property photos directly from the browser to Cloudflare R2 using short-lived, server-generated S3 presigned PUT URLs. Firebase Phone Authentication remains unchanged; Firebase Storage is not required.

## Cloudflare setup

1. Create a Cloudflare account and open **Storage & databases → R2**.
2. Create a **Standard** bucket, for example `sahayak-property-photos`.
3. In the bucket settings, connect a public custom domain such as `images.saha-yak.in`. Property listing photos are public content, so the read domain is intentionally public. Prefer a custom domain for production; the `r2.dev` development URL is rate-limited and intended for testing.
4. Create an R2 API token with **Object Read & Write** permission, scoped to this bucket only. Copy the Access Key ID and Secret Access Key once and store them as Render secrets.
5. Configure bucket CORS with the JSON below. Include any additional exact preview origins used by your team.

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

Add these variables to the existing Saha-yak backend service. Do not add the credentials to Vercel or the frontend.

| Variable | Value |
| --- | --- |
| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` | R2 token Access Key ID |
| `R2_SECRET_ACCESS_KEY` | R2 token Secret Access Key |
| `R2_BUCKET_NAME` | Exact bucket name |
| `R2_PUBLIC_BASE_URL` | Public custom domain, e.g. `https://images.saha-yak.in` |

The backend constructs an upload URL for a unique object path under `property-listings/{firebaseUid}/`, checks the caller's Firebase identity and Seller/Agent role, and signs the permitted MIME type. The signed URL expires after 10 minutes. The browser sends the file directly to R2; the API credentials never reach the browser.

## Limits and cost

The UI and API allow JPG, PNG and WebP images up to 8 MB each, with at most 8 images per listing. Cloudflare R2 Standard currently includes 10 GB-month storage, 1 million Class A operations and 10 million Class B operations per month, with no R2 egress charge. Usage above the included allowance is billed; check the current R2 pricing page before launch.

- [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [R2 S3 API setup](https://developers.cloudflare.com/r2/get-started/s3/)
- [R2 CORS configuration](https://developers.cloudflare.com/r2/buckets/cors/)
- [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)

## Rollout checklist

- [ ] Create bucket and public custom domain.
- [ ] Create bucket-scoped R2 API token.
- [ ] Set the five Render environment variables above.
- [ ] Apply bucket CORS policy.
- [ ] Deploy the backend and frontend changes.
- [ ] Test a seller upload from the live site and verify the saved public image URL loads.
