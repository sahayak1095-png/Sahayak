# Saha-yak

Saha-yak is a full-stack marketplace for local services, property discovery, stays, events and activity bookings.

## Technology

- **Frontend:** React 18, TypeScript and Vite
- **Backend:** ASP.NET Core 8 Web API
- **Database:** PostgreSQL with Entity Framework Core
- **Authentication:** Firebase Phone Authentication (OTP); administrator APIs require a trusted Firebase `admin=true` custom claim
- **Media:** S3-compatible object storage integration for resort and activity media
- **Hosting:** Vercel (frontend) and Render (backend)

## Repository layout

```text
Sahayak/
├── Sahayak.Backend/       # ASP.NET Core API, models, controllers and EF migrations
├── Sahayak.Frontend/      # React + TypeScript application
│   └── src/
│       ├── components/    # Shared UI and dialogs
│       ├── contexts/      # React contexts
│       ├── pages/         # Customer and administrator pages
│       └── services/      # Firebase auth and API clients
└── .github/workflows/     # CI and deployment workflows
```

## Local development

### Requirements

- .NET 8 SDK
- Node.js 22 or newer and npm
- PostgreSQL

### Backend

Configure a local PostgreSQL connection using the `ConnectionStrings:DefaultConnection` setting in user secrets or local configuration. For hosted environments, the backend also supports `DATABASE_URL`.

Set the Firebase project ID using `Firebase:ProjectId` or `FIREBASE_PROJECT_ID`. Do not commit database passwords, Firebase service credentials, storage credentials or other secrets.

From the repository root:

```bash
cd Sahayak.Backend
dotnet restore
dotnet run
```

The API's local address is shown by ASP.NET Core when the server starts. Apply Entity Framework migrations to the configured database before testing features that require newly introduced tables:

```bash
dotnet ef database update
```

### Frontend

The frontend expects `VITE_API_URL` to be the backend origin (for example, `http://localhost:4000`). The API client appends `/api` itself, so do not include the `/api` suffix.

Configure these Firebase client settings in the frontend environment:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

Then run the install command to synchronize the local dependency tree with the checked-in package manifest:

```bash
cd Sahayak.Frontend
npm install
npm run dev
```

Create a production build with:

```bash
npm run build
```

## Main application areas

- **Services:** Browse service categories and submit service requests.
- **Properties:** Discover listings, contact owners and request visits.
- **Stays:** Browse resorts and homestays, enquire, request bookings and submit payment details for administrator review.
- **Events:** Submit event and venue enquiries.
- **Activities:** Browse published experiences, select a date and slot, and request a booking. Administrators create activities, add host details, pickup locations, timings, slots, photos and video, then confirm or reject booking requests.
- **Customer workspace:** Review personal service, property and stay activity.
- **Admin workspace:** Manage users, listings, enquiries, payments, notifications, activities and booking reviews.

## Activity API

The activity workflow is backed by the following API routes:

| Method | Route | Access |
|---|---|---|
| GET | `/api/activities` | Public published activities |
| POST | `/api/activities/bookings` | Signed-in customer |
| GET | `/api/activities/bookings/mine` | Signed-in customer |
| GET | `/api/activities/admin` | Administrator |
| POST | `/api/activities/admin` | Administrator |
| PUT | `/api/activities/admin/{id}` | Administrator |
| DELETE | `/api/activities/admin/{id}` | Administrator |
| GET | `/api/activities/bookings/admin` | Administrator |
| PUT | `/api/activities/bookings/admin/{id}` | Administrator |

## Authentication and security

- Customer sign-in uses Firebase phone OTP.
- The backend validates Firebase ID tokens.
- Administrator-only endpoints check the Firebase `admin=true` custom claim.
- Do not use demo passwords or bypass Firebase authentication for administrator access.
- Never commit API keys, tokens, OTPs, database credentials or private storage credentials. Keep secrets in local environment configuration or the hosting provider's secret manager.

## Deployment

- The frontend is deployed to the configured Vercel project. The `deploy-vercel.yml` workflow is configured for pushes to `main` that affect the frontend or that workflow.
- The Render backend uses the service's configured auto-deploy behavior for changes to the backend.
- `deploy-full.yml` is a manually dispatched full-deployment workflow. Review its settings and required secrets before running it.
- Pull requests should pass the repository validation workflow before merge. Production deployment and database migrations should be reviewed separately from feature implementation.

## Operational notes

The pull request validation workflow builds both projects, reports npm dependency advisories, and preserves the synchronized frontend lockfile as a build artifact for review.

- Keep database migrations in source control whenever EF Core models change.
- Verify the relevant customer and administrator journeys in a preview environment before promoting a change to production.
- Treat successful page delivery as distinct from successful end-to-end booking, payment, authentication or notification testing.
