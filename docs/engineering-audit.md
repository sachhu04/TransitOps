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
