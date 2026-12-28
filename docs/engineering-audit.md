# TransitOps engineering audit

TransitOps is an operations workspace for fleet managers, dispatchers, safety officers, financial analysts, and administrators. Browser pages handle forms and tables. Next.js API routes verify the session, check permissions, and use Prisma to read or write PostgreSQL. Dashboard and reporting routes aggregate operational data. EmailJS delivers invitation and password reset messages. The Pages Router already fits this single application and keeps deployment simple.

## Baseline at `1c24d93`

`npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` (12 tests), and `npm run build` completed on Node 26. Lint reported eight warnings, including three from a local untracked script. The GitHub workflow never ran the tests. There was no standard local environment example or versioned database migration directory. The registry could not be reached for `npm audit`.

| Priority | Original behavior | Planned change and trade-off |
| --- | --- | --- |
| P0 | A built-in signing key, a credential in browser storage, and logout that leaves the authorization cookie alive | Use a required deployment key and an HTTP-only cookie. Resolve current user state on protected requests. This adds a database lookup but makes account deletion and role changes effective immediately. |
| P0 | Two dispatches can reserve the same vehicle or driver, and concurrent completion can update counters twice | Move trip rules into a service and use conditional writes in a transaction. Return a conflict when another request took the same resource. |
| P1 | Page routes duplicate fetch logic and some treat API failures as empty data | Share request handling and distinguish loading, empty, and failure states. Keep domain-specific error messages close to the relevant form. |
| P1 | Navigation duplicates role logic, and the login screen delays the form while showing estimated fleet figures | Simplify sign-in and make mobile navigation usable with a keyboard. Use the current palette and components. |
| P1 | Recovery links can use the request host, and reset and invitation tokens can be consumed in separate writes | Use a configured application origin and consume each token alongside its account change. |
| P1 | CI skips tests and setup guidance overstates what is deployed and verified | Run the same checks locally and in CI. Document the local database and email requirements and the remaining production work. |

Also reviewed the fleet, driver, maintenance, fuel, expenses, dashboard, reports, audit, notes, notifications, seed and support scripts, shared UI, and build configuration. The reliability work prioritizes account and trip flows because they control access and resource assignment. The final findings record issues outside that implementation scope.

## Before and after

| Area | Before | After |
| --- | --- | --- |
| Session lifecycle | The browser stored a token in JavaScript storage. Sign-out only removed that copy. The server trusted the token's original role. | An HTTP-only cookie is the browser credential and sign-out clears it. The server checks the current role, archived status, and session version. Resetting a password increases that version and invalidates earlier sessions. |
| Dispatch | The application read availability before doing an unconditional update. Duplicate completion requests could change the odometer and driver counter twice. The form recorded 150 km for every trip. | The service claims a vehicle and driver with conditional writes. PostgreSQL rolls back the first claim if the second fails. A completion request must change the previous trip state before touching counters. The dispatcher enters the planned distance and schedules. |
| Maintenance | Starting or completing maintenance could overwrite the status of a vehicle assigned to a trip. | Starting service requires an available vehicle. Completing service releases an in-shop vehicle only after its active maintenance records are complete. License reminders send operators to the driver directory to record a verified expiry date. |
| Navigation and forms | Sign-in hid behind an intro animation. Search showed a different list from the sidebar. Several settings appeared editable without persistence. | Sign-in opens directly, search and sidebar use one page list, and the mobile drawer traps keyboard focus and restores it after closing. Settings shows the signed-in account and working administrator tools. |
| Financial reporting | Dashboard and analytics charts displayed hardcoded figures. Per-vehicle revenue estimated a fixed rate regardless of stored revenue. | Trend charts show recorded revenue and costs, with their date window, currency, and time zone labeled. Per-vehicle reports use recorded revenue and leave ROI unavailable when acquisition cost is missing. |
| Setup and verification | CI compiled without running tests. Fresh setup relied on schema push and the demo seed deleted existing records. | The schema has versioned migrations. CI provisions PostgreSQL and runs the same command as local checks. The demo seed refuses remote or nonempty databases. |

## Decisions to defend in an interview

- **Keep the Pages Router.** One Next.js application can handle the interface, server endpoints, and authentication at the current scale. Splitting the API into another service would add deployments and network calls without solving the observed problems.
- **Put rules close to the data they protect.** The route translates a bad request into a useful HTTP response. The trip service decides which state changes are legal. The database transaction makes the related writes succeed or fail together, even when two dispatchers act at the same time.
- **Use the signed cookie as a reference to the current account.** The signature checks that the application issued the credential. The database lookup answers whether that account can still use it. The extra read makes account and permission changes effective on the next request.
- **Store migrations as reviewable SQL.** A migration gives each database an ordered record of changes. A baseline supports new databases, and an existing database needs a schema comparison before recording that baseline as applied.
- **Treat reporting as a data contract.** The financial trend uses completed trip revenue, completed maintenance, fuel logs, and other expenses. Fuel and maintenance expense categories are excluded from that trend to avoid counting a dedicated log twice. The chart exposes the underlying values in a table so its information remains readable without interpreting colors or lines.

## Remaining work

- The application assumes a single fleet organization. Team invitations govern access to that shared workspace. Multi-organization isolation would require explicit ownership on operational records and authorization checks around every query.
- Fleet, trip, and reporting queries still need bounded pagination and representative load tests before large deployments. Reporting currently uses floating point currency fields. Moving to integer minor units or an exact decimal type needs a data migration and reconciliation.
- Dispatch captures planned distance. Completion still treats it as the mileage increment. Capturing an actual odometer reading and a recorded revenue amount at completion would make reporting more accurate. Trips without recorded revenue contribute zero to totals.
- Email delivery depends on external EmailJS configuration. There is no durable retry queue. The account limiter bounds attempts per address and would benefit from network or edge limits and scheduled cleanup of old rows.
- Sign-out clears the browser credential. Individual stolen credentials have no per-device revocation mechanism. A password reset or signing-key rotation invalidates earlier credentials.
- Some larger Pages Router screens and older one-off operator scripts still need targeted cleanup.

## Reference material

- The sign-in form uses visible labels, familiar autofill fields, and actionable errors. The table wrapper keeps horizontal scrolling reachable from the keyboard. The layouts use TransitOps components and its existing red accent. [USWDS templates](https://designsystem.digital.gov/page-templates/), [USWDS tables](https://designsystem.digital.gov/components/tables/), [UK Parliament form design](https://designsystem.parliament.uk/how-tos/designing-forms).
- Cookie flags follow the OWASP session guidance. Prisma's transaction documentation describes using conditional writes to detect concurrent changes and handling serialization conflicts. [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [Prisma transaction documentation](https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions).

## Verification results

- The local CI command passed formatting, TypeScript, the production build, and 12 Vitest tests. Four of those tests used PostgreSQL and covered rollback, concurrent dispatch and completion, maintenance conflicts, and expired licenses staying ineligible after a reminder action. ESLint had zero errors and reported three warnings in a preexisting untracked PDF script. The final npm advisory audit reported zero known vulnerabilities in the lockfile.
- Both migration files applied successfully on a fresh local PostgreSQL database. The demo seed populated a separate local database with five roles and example fleet records.
- The production server ran locally. Chrome at 1440 × 900 and 390 × 844 verified protected-page sign-in, the chart, the mobile drawer with Escape and focus return, dispatch with a user-entered distance, duplicate-completion rejection, and sign-out. The final phone viewport had no horizontal page overflow and allowed the trip form to scroll with the page. [Desktop dashboard](screenshots/dashboard-desktop.png), [phone sign-in](screenshots/login-phone.png), [phone dispatch](screenshots/trips-phone.png).
- Local HTTP checks verified role enforcement, one-time invitation and reset links, and revocation of an existing session after a password change. Email delivery and hosted deployment were outside local verification. The project database was untouched.

## Hosted rollout boundary

The Git history references a Vercel deployment. Before merging this branch into a deployment branch, confirm which environment it updates, create a fresh random signing secret, and complete the [existing database migration procedure](../README.md#existing-databases). The old application allowed dispatch races, so review existing dispatched trips for duplicate vehicle or driver assignments and reconcile those records before rollout. The new transaction prevents duplicate reservations through the application going forward. It does not retroactively repair records already written by the old version.

## Sign-in and recovery follow-up

Sign-in now uses email and password. The API ignores any role from the request and grants the role stored on the account. Sign-in, reset, and invitation screens share a compact layout with visible labels, password controls, and messages that distinguish bad credentials from a service outage. Chrome verified the routes and their failure states at desktop and phone widths. The full local check passed 15 tests.

A database created before the session migration can connect successfully and still fail sign-in. The server needs the `User.sessionVersion` column to invalidate sessions after password resets. Restarting the database does not add the column. Apply the existing migrations using the [existing database setup instructions](../README.md#existing-databases) before using this build with that database.

## Dashboard and workspace usability follow-up

The first screen now answers four dispatch questions. It shows how many vehicles are available, how many trips are in transit, how many are waiting for dispatch, and how many vehicles are in maintenance. Routes, registrations, and driver names replace raw IDs in the trip list. Open trips come first. The dashboard puts trip work and shift handoff above the financial trend. The vehicle-type filter has a visible label at every screen width and scopes only the fleet snapshot and its exports.

The trip board shows assigned resources and scheduled times in each row. It exposes older records with a “Show more trips” button and asks for confirmation before cancellation. Maintenance now uses normal page scrolling, labels all form controls, and defaults to scheduling a service. Fuel and expense forms now submit date-only values as required by the API, display feedback in the form, and show expenses saved without a trip. At tablet widths the navigation drawer leaves more space for the primary content.

Checks used a local database of synthetic records. Browser scenarios passed for administrator, dispatcher, and finance views, CSV export, cancellation, note posting and retry, and successful fuel and expense saves. All eight workspace pages fit the 390 px viewport, with wide tables scrolling within their own regions. The 768 px finance layout used the navigation drawer. Axe reported no violations in its automated WCAG A and AA scan of the dashboard content. All 15 tests and the production build passed. The design keeps common tasks on the first screen and reserves separate views for detailed records. [DWP data interface guidance](https://design-system.dwp.gov.uk/get-started/data-interfaces), [USWDS table guidance](https://designsystem.digital.gov/components/tables/).
