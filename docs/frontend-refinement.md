# Frontend refinement

The audit treated TransitOps as an operations workspace for dispatchers, fleet and safety staff, finance, and administrators. The workspace already separates those tasks into role-aware views with shared navigation and controls. The earlier dashboard redesign stays in place.

| Screen | Audit finding | Result |
| --- | --- | --- |
| Home | The root redirected to sign-in with no product explanation. | Public landing page with an actual dashboard screenshot, implemented capabilities, and sign-in. |
| Sign-in and password recovery | The account screens were consistent, but missing-token routes produced a hydration error. | Shared branding links home, entry motion is optional, and token-dependent UI waits for the client URL. |
| Dashboard and trip board | The earlier workflow already prioritized vehicle availability, trips, and shift notes. | Kept the layout and actions. Shared contrast, motion, and focus improvements apply. |
| Fleet | Model search did not match everything the placeholder promised. Sorting was configured without an interface. Some roles saw controls their API role could not use. | Labeled search, make/model matching, keyboard-sortable headers, and actions aligned with server permissions. |
| Drivers | Filters used raw status values and repeated action buttons had no accessible name. | Visible filter labels, readable status names, a reset action, and named driver menus. |
| Maintenance and Fuel & Expenses | The scheduling and recording forms already worked in the latest baseline. | Kept data flow and forms. Shared dialogs fit short viewports and respect reduced motion. |
| Analytics | The financial table was already available as an alternative to the chart. | Kept exact table values and improved chart axis labels and dark theme tooltips. |
| Settings | Invitation feedback disappeared with the toast. Deletion used a native browser prompt. | Inline feedback and pending states, named tables, and the shared confirmation dialog. |

The landing page reuses the established red accent, icon library, and the real dashboard screenshot with synthetic records. [Fleetio’s dashboard documentation](https://help.fleetio.com/en_US/dashboard-overview) informed the emphasis on operational tasks. [DWP’s data interface guidance](https://design-system.dwp.gov.uk/get-started/data-interfaces) and [USWDS table guidance](https://designsystem.digital.gov/components/table/) informed the filter and table decisions. [Tabler](https://docs.tabler.io/ui/getting-started) is MIT licensed and uses Bootstrap. Its layout was a reference for density. The application continues to use its existing React, Tailwind, shadcn, and Base UI components.

There are no new dependencies or changes to API routes, authentication rules, migrations, environment configuration, or the email provider. CSS entry motion runs without delaying navigation. Shared overlay and loading motion respects reduced motion.

[Desktop landing](screenshots/landing-desktop.png) · [Phone landing](screenshots/landing-phone.png)

## Verification

- The unchanged `npm run ci` command passed on Node 24 with a disposable PostgreSQL database. All 15 tests and the production build passed. ESLint reported only three preexisting warnings in the local ignored PDF script.
- Chrome checked public and workspace routes at 1440, 768, 390, and 320 px. There was no page-level overflow or unexpected runtime error in the route audit. Automated axe WCAG A/AA scans of the checked light and dark pages and mobile dialogs reported no violations.
- Browser scenarios passed for landing and login navigation, anonymous dashboard redirect, dashboard filtering and CSV export, trip cancellation, shift notes, and fuel and expense entry. The invitation workflow produced a setup link, the invited user activated the account and signed in, and password reset invalidated the old session. Logout redirected to sign-in.
- Email delivery was intercepted locally at the provider boundary for the invitation and recovery checks. No live email was sent and production was not changed.
