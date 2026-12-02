# Contributing to DecisionHarbor

Issues and pull requests are welcome. Use fictional data when sharing sample records, screenshots, and logs.

## Develop locally

```sh
npm ci
npm run dev
npm test
npm run typecheck
npm run build
```

The app opens in demo mode by default. To test navigation, open a decision, inspect its sources, then switch projects and search for the decision again. Check the same flow on a narrow viewport.

## Add or improve a connector

- Start with a read-only scope and one selected source.
- Normalize provider records in `src/lib/source-connectors.ts` and retain stable source IDs and links.
- Cover missing permissions, failed requests, and revoked source access with synthetic fixtures.
- Keep credentials on the server. Use an environment variable for each credential.
- Document any limitations, including history windows, pagination, and renewal.

Please keep changes focused and explain how you tested them.
