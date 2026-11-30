# Findings: apps.site_3

No defects found. Checked and cleared:

- `packageIcon` guards with `hasOwnKey`, so names like `__proto__` or `constructor` miss. Packages without an icon (export, scale, text-tools and others) are the intentional `AWAITING_SKETCH` list in `__tests__/releaseIcons.test.ts`.
- Every `package:` placement in `registry.ts` names a real `packages/*` directory.
- A sample of demo descriptions matches the demo code: clock pass lengths (3 s and 4 s), timeline frames at 12 fps, swarm +40, Bridge on Alt+J.
- `useVisiblePoll` returns nothing from its effect, since `VisibleRaf.request()` returns `void`. It reads `poll` through `useLatest` inside `useVisibleRaf`.
- `goFront` sends a synthetic `hashchange`. The site's listeners (`App.tsx`, `WeaselDemos.tsx`) re-read `location` and never use `oldURL`/`newURL`.
- `DEMO_SOURCES[meta.path]` and `TIMESTAMPS[meta.path]` are looked up only by fixed literal paths, never by user input.

## Files read
apps/site/registry.ts
apps/site/releaseIcons.ts
apps/site/routes.ts
apps/site/testIcons.ts
apps/site/typography.css
apps/site/useVisiblePoll.ts

<!-- done: 0 findings, files read: 6 -->
