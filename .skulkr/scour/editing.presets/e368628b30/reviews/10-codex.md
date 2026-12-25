## The internal select picker still controls group entry under a tools takeover
- where: packages/editing/src/presets/select.ts:20 (selectPreset.build)
- scenario: A canvas using `presets.draw` switches to an externally managed `ToolsApi` with a selection-capable active tool and retains a `selectTool.pickBest` callback that returns null over a group. The preset contribution survives the takeover and calls that callback, so double-click cannot enter the group. `SceneCanvasSelectTool` documents that the internal picker override is ignored under a takeover.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas.tsx, packages/core/src/canvas/SceneCanvas/presetBuild.ts
- size: function
- cause: group-entry picker reads the internal tool override without checking tool ownership
- confidence: sure

## The offered select tool binds leaving a group without providing the action
- where: packages/editing/src/presets/tools.ts:27 (selectToolsOfferedPreset.build)
- scenario: Mount `features={[presets.selectTools]}` with a supplied `enteredGroup` API, enter a group through that API, then press empty canvas outside its bounds with Select active. The tool routes that press to `group.leave`, but only `selectPreset` supplies the action, so the group remains entered and its siblings stay outside the pick scope.
- evidence: read
- severity: low
- fix: packages/editing/src/presets/select.ts, packages/editing/src/tools/select/groupEntry.ts
- size: function
- cause: tool binding and action are installed by different presets
- confidence: sure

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

<!-- done: 2 findings, files read: 12 -->
