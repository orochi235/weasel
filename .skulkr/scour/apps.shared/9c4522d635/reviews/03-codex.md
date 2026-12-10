# apps.shared review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: build labels, chunk recovery, shared font and lab configuration, documentation and routes, preference round-trip helpers, and release summaries.

## Findings

1. **A chunk recovery reload in one app can suppress recovery in another app.** The shared recovery helper stores a single timestamp per origin and tab, without a pathname or app identifier (`apps/shared/chunkReload.ts:19`, `:29`). Multiple entries install the helper, including the site and Draw. If a user moves between two same-origin app routes in the same tab after a recovery reload, a stale chunk on the second route within 30 seconds can surface as a load error even though that route has never retried.
