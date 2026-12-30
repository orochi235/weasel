## Shift-click range selection can take nodes hidden in the clicked view
- where: packages/editing/src/presets/tools.ts:34 (selectToolsOfferedPreset.build)
- scenario: In multiple-selection mode, click an object and Shift-click a second object in a registered view that masks a layer visible in the surface view. If an object on that layer lies between the two endpoints, the range can select it even though a click in the same view cannot hit it. The point picker receives the press's view ID, but the range callback reads the surface camera and layer gates.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/presetBuild.ts, packages/core/src/canvas/SceneCanvas/useScenePickers.ts, packages/editing/src/tools/select/usePickerSelectTool.ts, packages/editing/src/tools/select/selectPick.ts, packages/editing/src/tools/select/selectDeep.ts
- size: design
- cause: routed view omitted from range selection
- confidence: sure

## Group entry can reuse a hit from before a tool switch
- where: packages/editing/src/presets/select.ts:18 (selectPreset.build)
- scenario: Click the top-level object covering a group, switch to lasso, then hide that object in the layer panel and double-click the now-exposed group at the same canvas point. Group entry should pick the exposed group. Instead the contribution reuses the old object ID because the cached select press matches the coordinates and view. Lasso records no select press, so the contribution never asks this preset's live picker.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/group/enterGroup.ts, packages/editing/src/tools/select/pressRecords.ts, packages/editing/src/tools/select/selectPick.ts, packages/editing/src/tools/select/selectDeep.ts, packages/editing/src/tools/select/groupEntry.ts
- size: design
- cause: select press records lack gesture identity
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

<!-- done: 2 findings, files read: 13 -->
