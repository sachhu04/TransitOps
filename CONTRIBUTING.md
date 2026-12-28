# Contributing

Follow the local setup in [README.md](README.md). Use a local PostgreSQL database for development and a separate disposable localhost database for integration tests.

Run `npm run ci` before opening a pull request. If a change affects concurrency or database state, set `TRANSITOPS_TEST_DATABASE_URL` to your test database and include the result from `npm test`. Keep Prisma schema changes and their SQL migrations in the same commit.

Use `npm run format` to apply formatting. Keep route validation at the API boundary, and keep multi-record rules together in a service when they need a transaction. Include the original problem, expected behavior, and verification in the pull request.
