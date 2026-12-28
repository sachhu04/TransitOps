# TransitOps

TransitOps is a fleet operations workspace for dispatchers, fleet managers, safety officers, finance analysts, and administrators. It keeps vehicle availability, driver assignments, trips, maintenance, fuel, expenses, and account invitations in one application.

The public landing page previews the dashboard with sample fleet data. Workspace access is by invitation. [Open the live site](https://trytransitops.vercel.app).

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0891B2?style=for-the-badge&logo=tailwindcss&logoColor=white) ![Prisma](https://img.shields.io/badge/Prisma-5A67D8?style=for-the-badge&logo=prisma&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)

![TransitOps landing page with a preview of the fleet dashboard](docs/screenshots/landing-desktop.png)

- **Dispatch** reserves a vehicle and a driver together. Completing a trip releases both and records the trip distance once.
- **Fleet and safety** track the vehicle registry, driver licenses, and scheduled and active maintenance.
- **Finance** records fuel and expenses and displays trends based on recorded revenue and costs. PDF and CSV exports are available where listed in the interface.
- **Administration** manages invitations and active accounts. The API decides which actions each role can take.

## Run locally

Use Node.js 24 and PostgreSQL. Create an empty local PostgreSQL database named `transitops`, then copy the environment template and generate a signing secret.

```sh
cp .env.example .env
openssl rand -hex 32
```

Put the generated value in `JWT_SECRET` and set `DATABASE_URL` and `DIRECT_URL` in `.env` to your local database. The example credentials are placeholders. For a hosted database, use a direct connection for migrations and the runtime connection recommended by your provider.

Install dependencies and apply the migrations after configuring `.env`.

```sh
npm ci
npx prisma migrate deploy
```

To explore the example fleet, set `TRANSITOPS_DEMO_PASSWORD` to a password of at least 12 characters, then run `npm run seed` once on the empty local database. Sign in as `admin@transitops.in` with your chosen password. TransitOps loads the account’s assigned role after sign-in. The demo also creates manager, dispatcher, safety, and finance accounts at `@transitops.in` with the same password. For an unseeded installation, supply `TRANSITOPS_ADMIN_EMAIL` and `TRANSITOPS_ADMIN_PASSWORD` in your shell or local `.env` and run `npm run admin:create` against the intended database. The command does not change an existing account.

Run `npm run dev` and open <http://localhost:3000> for the public landing page. Choose **Sign in** or open `/login` directly. Invitations and password reset emails need the EmailJS entries in `.env.example`. The EmailJS template expects `to_email`, `subject`, and `message`. Set `NEXT_PUBLIC_APP_URL` to the HTTPS deployment origin when hosting the app.

### Existing databases

The first migration represents the schema used before migrations were added. A new database can apply both migrations directly. On an existing database that already has the original tables, back up and compare the schema with the baseline first. If they match, mark the baseline applied with `npx prisma migrate resolve --applied 20261228000000_baseline`, then run `npx prisma migrate deploy`. Investigate drift before applying changes. Reconfigure any installation that used a sample signing secret with a fresh random secret. Existing sessions will require a fresh sign-in.

## Architecture

One Next.js Pages Router app serves the React UI and the server-side API routes. The browser requests data from the same origin. Protected API routes verify the session and apply the role permissions for the action. Prisma connects the server to PostgreSQL. Account emails go through EmailJS from the server.

```mermaid
flowchart TB
    Browser[React UI in the browser] -->|Same-origin API requests| API
    subgraph Server[Next.js server]
        API[API routes]
        API --> Auth[Session verification]
        API --> Operations[Trip and maintenance rules]
        API --> Prisma[Prisma Client]
        Auth --> Prisma
        Operations --> Prisma
    end
    Prisma --> DB[(PostgreSQL)]
    API -->|Account emails| Email[EmailJS]
```

| Area | Responsibility |
| --- | --- |
| `pages/` and `components/` | Render the interface, collect user input, and show request results |
| `pages/api/` | Handle HTTP methods, validate input, check roles, and return JSON with status codes |
| `lib/auth.ts` | Issue session cookies, verify tokens, and look up the current account |
| `lib/trips/` and `lib/maintenance.ts` | Update trip, service, and assignment records in transactions |
| `lib/prisma.ts` and `lib/email.ts` | Connect to PostgreSQL through Prisma and send account email through EmailJS |
| `prisma/` | Describe the database schema, version its changes, and generate local demo data |
| `__tests__/` | Cover session behavior and verify trip transactions against PostgreSQL |

A transaction is a group of database changes that must succeed together. If a dispatcher claims a vehicle and the driver claim fails, PostgreSQL rolls the vehicle claim back. A conditional write checks availability as part of the change itself, so two dispatchers cannot both claim the same available vehicle.

The browser stores a signed session token in an HTTP-only cookie and includes it with API requests. The server verifies the token and checks the current account and session version. A successful password reset increases that version and invalidates older sessions.

## Checks

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run ci` runs all five checks. `npm run typecheck` generates Next.js declarations before running TypeScript, so it works on a fresh checkout before a dev server or build has run. To include the PostgreSQL integration tests, set `TRANSITOPS_TEST_DATABASE_URL` to a disposable local database with the migrations applied. GitHub Actions provisions that database and applies the migrations automatically. Use `npm run start` after a successful build.

## Screenshots

The operations dashboard shows fleet availability, recent trips, shift notes, and recorded costs. These screenshots use the local demo fleet.

![TransitOps operations dashboard in dark mode](docs/screenshots/dashboard-desktop.png)

- **Dashboard preview** [Light](docs/screenshots/dashboard-preview-light.png) · [Dark](docs/screenshots/dashboard-preview-dark.png)
- **On a phone** [Landing page](docs/screenshots/landing-phone.png) · [Dashboard](docs/screenshots/dashboard-phone.png) · [Dispatch](docs/screenshots/trips-phone.png)
- **Sign-in** [Desktop](docs/screenshots/login-desktop.png) · [Phone](docs/screenshots/login-phone.png)

See the [engineering audit and verification report](docs/engineering-audit.md) for decisions, validation, and known gaps.

See the [frontend refinement audit](docs/frontend-refinement.md) for the landing page, design references, and workspace checks.
