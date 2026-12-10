# Findings: apps.site_3

No defects found. Checked and cleared:

- `useVisiblePoll`: `loop.request()` returns `void`, so the effect returns no stray cleanup; `useVisibleRaf` reads `poll` through `useLatest`, so a new `poll` is picked up.
- `packageIcon`: guarded by `hasOwnKey`. Packages with no badge (export, paint-kinds, prefs-editor, prefs-schema, scale, text-tools, tiles, ui-canvas, lottie) are tracked by `AWAITING_SKETCH` in `apps/site/__tests__/releaseIcons.test.ts`.
- `registry.ts`: each entry's `path` matches its `load` import. `DEMO_SOURCES` and `TIMESTAMPS` are keyed by literal paths, not user input. Spot-checked these API names in descriptions, and all exist: `unpackSvgFiles`, `shareBrushSize`, `createSpacingHintsPreset`, `useSnipTool`, `planSnip`, `sceneGridRegions`, `stepPresentation`.
- `routes.ts`: an empty hash and `#` both resolve to the front page. `releasesRouteFor` passes through ids that are not release pages unchanged.

## Files read
apps/site/registry.ts
apps/site/releaseIcons.ts
apps/site/routes.ts
apps/site/testIcons.ts
apps/site/typography.css
apps/site/useVisiblePoll.ts

<!-- done: 0 findings, files read: 6 -->
