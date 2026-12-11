# Findings: editing.presets

No defects found. These files only declare presets. I traced the calls whose behavior could go wrong:

- `clipboardPasteCopiedAction` is `clipboard.pasteEvent`, and `ingest` holds it back, as `edit.ts`'s doc says (`packages/core/src/interactions/actions/useActionSet.ts:83`).
- `select.ts` reads the live picker through `PresetBuildContext.pick.bestIn`, which passes `viewId` through.
- `shapeToolsOfferedPreset` spreads `onCountChange` over `insert` options. `onCountChange` is not one of those options, so nothing the consumer sets is lost.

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
