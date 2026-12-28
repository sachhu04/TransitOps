# TransitOps

TransitOps is a fleet operations workspace for dispatchers, fleet managers, safety officers, finance analysts, and administrators. It keeps vehicle availability, driver assignments, trips, maintenance, fuel, expenses, and account invitations in one application.

The public landing page previews the dashboard with sample fleet data. Workspace access is by invitation. [Open the live site](https://trytransitops.vercel.app).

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

## How the code is organized

```mermaid
flowchart LR
    Browser[Pages and components] -->|Same-origin JSON requests| API[Next.js API routes]
    API --> Auth[Session and role checks]
    API --> Services[Trip and maintenance rules]
    Auth --> Prisma
    Services --> Prisma[Prisma Client]
    API --> Prisma
    Prisma --> DB[(PostgreSQL)]
    API --> Email[EmailJS]
```

| Area | Responsibility |
| --- | --- |
| `pages/` and `components/` | Render the interface, collect user input, and show request results |
| `pages/api/` | Handle HTTP methods, check roles, parse input, and return status codes |
| `lib/auth.ts` | Issue sessions and check the current account before a protected request |
| `lib/trips/` and `lib/maintenance.ts` | Keep changes to operational records consistent when requests overlap |
| `prisma/` | Describe the database schema, version its changes, and generate local demo data |
| `__tests__/` | Cover session behavior and real PostgreSQL transaction behavior |

A transaction is a group of database changes that must succeed together. If a dispatcher claims a vehicle and the driver claim fails, PostgreSQL rolls the vehicle claim back. A conditional write checks availability as part of the change itself, so two dispatchers cannot both claim the same available vehicle.

The browser keeps the session in an HTTP-only cookie. JavaScript cannot read that cookie. The server checks the signature, looks up the account, and checks its current role and session version. A successful password reset increases the version and invalidates old sessions.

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

- **Dashboard preview** [Light](docs/screenshots/dashboard-preview-light.png) · [Dark](docs/screenshots/dashboard-preview-dark.png)
- **Landing page** [Desktop](docs/screenshots/landing-desktop.png) · [Phone](docs/screenshots/landing-phone.png)
- **Workspace** [Desktop dashboard](docs/screenshots/dashboard-desktop.png) · [Phone dashboard](docs/screenshots/dashboard-phone.png) · [Phone dispatch](docs/screenshots/trips-phone.png)
- **Sign-in** [Desktop](docs/screenshots/login-desktop.png) · [Phone](docs/screenshots/login-phone.png)

See the [engineering audit and verification report](docs/engineering-audit.md) for decisions, validation, and known gaps.

See the [frontend refinement audit](docs/frontend-refinement.md) for the landing page, design references, and workspace checks.
