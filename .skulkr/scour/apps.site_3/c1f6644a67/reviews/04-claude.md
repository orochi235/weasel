# Findings: apps.site_3

No defects found. What was checked:

- `apps/site/releaseIcons.ts`: published packages with no icon (export, lottie, paint-kinds, prefs-editor, prefs-schema, scale, text-tools, tiles, ui-canvas) are tracked by the `AWAITING_SKETCH` list in `apps/site/__tests__/releaseIcons.test.ts`. `packageIcon` checks keys with `hasOwnKey`, so a name like `__proto__` can't reach the prototype chain.
- `apps/site/useVisiblePoll.ts`: `useVisibleRaf` keeps the latest frame callback through `useLatest`, so a new `poll` or `ms` isn't stale. `request()` returns void, so the effect returns no cleanup.
- `apps/site/routes.ts`: `routeOf`, `releasesRouteFor` and `goFront` are correct for the IDs the site defines.
- `apps/site/registry.ts`: demo IDs are unique. Demos that share `EffectChartDemo.tsx` share its sources and timestamps, which is correct. Claims I spot-checked against the demo code all hold: preset lists, durations, dwell and radius, counts, and the names of the APIs each description cites.

## Files read
apps/site/registry.ts
apps/site/releaseIcons.ts
apps/site/routes.ts
apps/site/testIcons.ts
apps/site/typography.css
apps/site/useVisiblePoll.ts

<!-- done: 0 findings, files read: 6 -->
