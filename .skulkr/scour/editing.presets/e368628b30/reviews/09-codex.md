## Group entry can choose a different group from the press that selected it
- where: packages/editing/src/presets/select.ts:22 (selectPreset.build)
- scenario: With two overlapping groups, supply a typed selectTool.pickBest override that prefers a group outside the current selection when the pointer hits both. The select tool's press picks the other group and changes the selection. The double-click then calls the override again with that changed selection and can enter the original group. Group entry should use the target resolved by the relevant press.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/usePickerSelectTool.ts, packages/editing/src/actions/group/enterGroup.ts
- size: design
- cause: repicking after selection changes
- confidence: likely

## Group entry honors the internal picker override during a tools takeover
- where: packages/editing/src/presets/select.ts:20 (selectPreset.build)
- scenario: Pass an external ToolsApi with a node.select-capable tool, enable presets.select, and leave selectTool.pickBest set to prefer the lower of two overlapping groups. SceneCanvas documents that this override is ignored during a takeover. The surface still installs the group-entry contribution and an unclaimed double-click enters the lower group because the contribution still calls the override.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/SceneCanvas.tsx, packages/core/src/canvas/SceneCanvas/presetBuild.ts
- size: function
- cause: the ambient picker reads an internal-tool option during takeover
- confidence: sure

## The standalone select toolkit binds group.leave without registering it
- where: packages/editing/src/presets/tools.ts:23 (selectToolsOfferedPreset)
- scenario: Mount the documented standalone presets.selectTools with the select tool active and pass an enteredGroup API already pointing at a group. Clicking empty canvas outside the group should leave it. The select tool binds group.leave on that press, but the toolkit only supplies the area, lasso and clear actions. The only preset supplying group.leave is select, so this canvas stays scoped to the entered group and cannot select outside it.
- evidence: read
- severity: low
- fix: packages/editing/src/presets/select.ts
- size: design
- cause: tool binding and action registration live in different preset branches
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

<!-- done: 3 findings, files read: 12 -->
