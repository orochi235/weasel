# Findings: apps.site_3

No defects found that I would defend to the fixer.

Checked and cleared:
- `releaseIcons.ts`: published packages absent from `PACKAGE_ICONS` (export, paint-kinds, prefs-editor, prefs-schema, scale, text-tools, tiles, ui-canvas, lottie) are tracked by `apps/site/__tests__/releaseIcons.test.ts` as `AWAITING_SKETCH`; `packageIcon` guards prototype keys with `hasOwnKey`.
- `routes.ts`: `releasesRouteFor` with a malformed `?v=` falls to `RELEASES_ID` (`isOlderRelease` requires `^\d+\.`); `DEMOS_ID` is resolved before `routeOf` in `WeaselDemos.tsx` `readHash`.
- `useVisiblePoll.ts`: `useVisibleRaf` reads `frame` through `useLatest`, so a changed `poll`/`ms` is seen; the loop is gated on visibility and owned by the hook.
- `registry.ts`: `DEMO_SOURCES` / `TIMESTAMPS` are keyed by fixed repo paths, not user input; the effect-chart variants sharing one path share its sources by design.

## Files read
apps/site/registry.ts
apps/site/releaseIcons.ts
apps/site/routes.ts
apps/site/testIcons.ts
apps/site/typography.css
apps/site/useVisiblePoll.ts

<!-- done: 0 findings, files read: 6 -->
