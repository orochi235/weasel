## A range click in a routed view can select nodes hidden in that view
- where: packages/editing/src/presets/tools.ts:34 (selectToolsOfferedPreset.build)
- scenario: On a canvas with a secondary view that hides one layer, click a visible shape in that view and Shift-click another with range selection enabled. A third shape between them on the hidden layer can join the selection if the surface shows that layer. The range should use the same view as the endpoint picks.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/usePickerSelectTool.ts, packages/editing/src/tools/select/selectPick.ts, packages/editing/src/tools/select/selectDeep.ts, packages/core/src/canvas/SceneCanvas/presetBuild.ts, packages/core/src/canvas/SceneCanvas/useScenePickers.ts
- size: design
- cause: Range queries omit the routed view and use the surface's camera and visible layers.
- confidence: sure

## Files read

packages/editing/src/presets/arrange.ts
packages/editing/src/presets/booleans.ts
packages/editing/src/presets/composites.ts
packages/editing/src/presets/edit.ts
packages/editing/src/presets/groupBox.ts
packages/editing/src/presets/ingest.ts
packages/editing/src/presets/insert.ts
packages/editing/src/presets/pathfinder.ts
packages/editing/src/presets/select.ts
packages/editing/src/presets/selection.ts
packages/editing/src/presets/selectionChrome.ts
packages/editing/src/presets/tools.ts
packages/editing/src/presets/transform.ts

<!-- done: 1 findings, files read: 13 -->
