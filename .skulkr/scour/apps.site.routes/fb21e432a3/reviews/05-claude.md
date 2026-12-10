# Findings: apps.site_3

No defects found that I would defend to a fixer.

Checked and cleared:
- `releaseIcons.ts`: published packages with no badge (export, paint-kinds, prefs-editor, prefs-schema, scale, text-tools, tiles, ui-canvas, lottie) are deliberate. `__tests__/releaseIcons.test.ts` pins them as `AWAITING_SKETCH`. `packageIcon` uses `hasOwnKey`, so prototype keys are safe.
- `useVisiblePoll.ts`: `useVisibleRaf` reads `frame` through `useLatest`, so a new `poll` or `ms` is picked up. `request()` returns void, so the effect returns no cleanup by accident, and the loop cancels itself on unmount.
- `routes.ts`: `routeOf`, `releasesRouteFor`, `atFront` and `goFront` are consistent with each other.
- `registry.ts`: `DEMO_SOURCES` and `TIMESTAMPS` are looked up by hard-coded paths, not user keys. I spot-checked these description figures against the demos and they match: the 20-unit grid in Transform; the 250 ms dwell and 30 px radius in Move + Snap; 900 ms and spring in Overlapping moves; 3 s passes in Clock; the 500 ms child timeline and `lerpOklab` in Timeline; 12 fps in Timeline to frames; 50 one-shots and 16 bands in Audio.

## Files read
apps/site/registry.ts
apps/site/releaseIcons.ts
apps/site/routes.ts
apps/site/testIcons.ts
apps/site/typography.css
apps/site/useVisiblePoll.ts

<!-- done: 0 findings, files read: 6 -->
