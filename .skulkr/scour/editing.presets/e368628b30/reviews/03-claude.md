# Findings: editing.presets

No defects found. Checked against the preset resolver (`resolveFeatures`, `useFeatureBindings`, `usePresetBuilds`),
`useActionSet`'s `YIELDS_TO` (clipboard.pasteEvent vs ingest), the select tool's picker fallback, tool-set
membership vs offered tool ids, and `withoutSelectRotate`. The one candidate, group entry picking with
`ctx.pick.bestIn` rather than `selectTool.pickBest`, is ruled in `docs/unruled.md` (non-tool picks take the
topmost hit; left as is).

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
