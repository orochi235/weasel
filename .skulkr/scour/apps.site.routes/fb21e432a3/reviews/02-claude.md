# Findings: apps.site_3

No defects found that I would defend to a fixer.

Checked and cleared:
- `useVisiblePoll.ts`: `loop.request()` returns `void`, so the effect returns no stray cleanup; the loop is stable for the component's lifetime and reads the latest `poll` through `useLatest`.
- `releaseIcons.ts`: the packages with no badge (export, lottie, paint-kinds, prefs-editor, prefs-schema, scale, text-tools, tiles, ui-canvas) are tracked in `AWAITING_SKETCH` in `__tests__/releaseIcons.test.ts`; `packageIcon` uses `hasOwnKey`, so prototype names return no badge.
- `routes.ts`: `__demos` is handled before `routeOf` in `WeaselDemos.tsx:51`; package pages go through `parsePackageRoute`, so they can't collide with demo ids.
- `registry.ts`: every demo id is unique, and several entries share `EffectChartDemo.tsx` on purpose. Spot checks of the descriptions against their demos all matched: lasso `defaultTools`, transform/swap/move-snap `features`, `selectTool`, `swapOnDrop`, quadtree `MAX_DEPTH = 5`, level-of-detail `layers` with `collapseBelowPx`, and editing `presets.draw` with `KIT_TOOL_IDS`. Not every description was verified against its demo.
- `testIcons.ts`: it adds path-tools' and rig's tables on top of the kit's (core, editing, shapes, paint-kinds, ui). No site demo names a kernel3d or diagram glyph.

## Files read
apps/site/registry.ts
apps/site/releaseIcons.ts
apps/site/routes.ts
apps/site/testIcons.ts
apps/site/typography.css
apps/site/useVisiblePoll.ts

<!-- done: 0 findings, files read: 6 -->
