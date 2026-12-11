# Findings: editing.presets

No defects found that I would defend to a fixer.

Checked and dismissed:
- `selectPreset`'s group-entry `pickHit` uses the canvas topmost pick, not `selectTool.pickBest`: ruled in `docs/unruled.md` (lines 1790, 2005) — `pickBest` steers only the select tool's own pick.
- `selectToolsOfferedPreset` forwards only `pickBest`/`extendClickLocked` from `selectTool`: the other fields (`move`, `resize`, `rotate`, `handleHitRadius`) reach their presets through `presetAmbient`, `ResizePolicyDeps` and the chrome layer; `poseDescriptor` is unused once `pickEvery`/`between` are supplied.
- `shapeToolsOfferedPreset` spreads `toolOptions.insert` (`behaviors`, `share` only — no `label`), so no option collides with a tool's own.
- Doc claims in `booleans.ts`, `selectionChrome.ts`, `edit.ts` (`clipboard.pasteEvent` held back beside `ingest`), `ingest.ts` and `composites.ts` match the code they describe.

## Files read
packages/editing/src/presets/arrange.ts
packages/editing/src/presets/booleans.ts
packages/editing/src/presets/composites.ts
packages/editing/src/presets/edit.ts
packages/editing/src/presets/ingest.ts
packages/editing/src/presets/insert.ts
packages/editing/src/presets/pathfinder.ts
packages/editing/src/presets/select.ts
packages/editing/src/presets/selection.ts
packages/editing/src/presets/selectionChrome.ts
packages/editing/src/presets/tools.ts
packages/editing/src/presets/transform.ts

<!-- done: 0 findings, files read: 12 -->
