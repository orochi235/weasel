## Group entry can reuse a select press from before a tool switch
- where: packages/editing/src/presets/select.ts:18 (selectPreset.build)
- scenario: Use the documented selection-aware `selectTool.pickBest` to pick a leaf of group A where groups A and B overlap. Switch to a tool with no select press handler that leaves the double-click unclaimed, then double-click at that same world point in the same view. The group entry installed here takes the old select tool's hit and enters A even if the current canvas picker hits B. The fallback at line 21 should answer because neither press of the new double-click ran the select tool.
- evidence: read
- severity: low
- fix: packages/editing/src/tools/select/pressRecords.ts, packages/editing/src/actions/group/enterGroup.ts, packages/editing/src/tools/select/selectPick.ts, packages/editing/src/tools/select/selectDeep.ts
- size: design
- cause: pointer coordinates and view id are used as press identity
- confidence: sure

## Range selection uses the surface's layer set for a press in another view
- where: packages/editing/src/presets/tools.ts:34 (selectToolsOfferedPreset.build)
- scenario: Give an inset view a layer filter that hides a rectangle between two visible rectangles. Select one visible endpoint and range-click the other in the inset. The endpoint hit uses the inset's routed picker, but the range uses the surface's `between` picker and can include the rectangle the inset hides. Both parts of the click should observe the inset's layer filter.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/usePickerSelectTool.ts, packages/editing/src/tools/select/selectPick.ts, packages/editing/src/tools/select/selectDeep.ts, packages/core/src/canvas/SceneCanvas/presetBuild.ts, packages/core/src/canvas/SceneCanvas/useScenePickers.ts
- size: design
- cause: range picker wired without routed view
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
