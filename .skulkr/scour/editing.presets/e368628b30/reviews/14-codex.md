## Range selection uses the surface's layer visibility and camera in a routed view
- where: packages/editing/src/presets/tools.ts:34 (selectToolsOfferedPreset.build)
- scenario: Set the selection's extend-click mode to range and click two nodes in an inset view whose layer filter hides a third node between them on the surface. The endpoint picks take the inset's view id, but the range can include the hidden third node. The same range should be computed over the inset's visible nodes and their positions in that view.
- evidence: read
- severity: medium
- fix: packages/editing/src/tools/select/usePickerSelectTool.ts, packages/editing/src/tools/select/selectPick.ts, packages/editing/src/tools/select/selectDeep.ts, packages/core/src/canvas/SceneCanvas/presetBuild.ts, packages/core/src/canvas/SceneCanvas/useScenePickers.ts
- size: design
- cause: range callback drops routed view context
- confidence: sure

## Group entry can reuse a Select hit after switching tools
- where: packages/editing/src/presets/select.ts:18 (selectPreset.build)
- scenario: Click an ungrouped node with Select, switch to Rect, then move that node away and put a group member under the same point through scene updates. Double-click the group member under Rect. The group-entry contribution uses the old ungrouped hit and declines instead of using its live picker and entering the group. Rect records no Select press, and pressRecords.at compares only selection identity, coordinates and view id, so the old record satisfies the lookup.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/group/enterGroup.ts, packages/editing/src/tools/select/pressRecords.ts, packages/editing/src/tools/select/selectPick.ts, packages/editing/src/tools/select/selectDeep.ts
- size: design
- cause: press record lacks gesture identity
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
