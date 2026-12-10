# Findings: apps.site_3

No defects found that I would defend to a fixer.

What was checked beyond reading:
- `useVisiblePoll.ts` against `packages/react/src/useVisibleRaf.ts`: the loop cancels on unmount, `request()` returns void so the effect has no stray cleanup, and a resume polls once at once, which matches its doc.
- `routes.ts` against `apps/shared/releaseMajor.ts` (`isOlderRelease`): a `?v=` that is not a semver, such as "Unreleased", stays on the current Releases page, as intended.
- `releaseIcons.ts`: the packages with no badge (export, lottie, paint-kinds, prefs-editor, prefs-schema, scale, text-tools, tiles, ui-canvas) are tracked by `AWAITING_SKETCH` in `apps/site/__tests__/releaseIcons.test.ts`, and `packageIcon` guards prototype keys with `hasOwnKey`.
- `registry.ts`: spot-checked description claims against the demos and found each one true: layer names in `SceneDemo`, swap's `tune`, lasso's `defaultTools`, the transform and multi-select `features` and `selectionOptions`, `textTools.whiteboard`, `nodeShapesOf(...).register(TEXT_PAINTER)`, the `ingestion.svg.unpack` option, the `weasel-dropover` class, dwell 250 ms, the 900 ms tween, 12 fps, quadtree depth 5, the d3 bars (12, 600 ms, i × 30), seven routing actions, the clock passes (3 s and 4 s), `ramp(0, 1000)`, `renderDebugSnapshot`, and swarm +40.
- `typography.css`: the only bare `<button>` outside `.ckd-canvas-wrap` is in `PageBoundary.tsx`, an error fallback. That file is not in this area, and it is a matter of style, not a defect.

## Files read
apps/site/registry.ts
apps/site/releaseIcons.ts
apps/site/routes.ts
apps/site/testIcons.ts
apps/site/typography.css
apps/site/useVisiblePoll.ts

<!-- done: 0 findings, files read: 6 -->
