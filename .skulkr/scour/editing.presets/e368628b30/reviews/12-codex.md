## Group entry can reuse a select press from before a tool switch
- where: packages/editing/src/presets/select.ts:18 (selectPreset.build)
- scenario: With select active, click where two groups overlap and use the documented selectTool.pickBest override to pick the lower group. Switch to lasso with L without moving the pointer, then double-click. Lasso supports node.select and records no select press, so group.enter should use the canvas's current top hit. Instead pressRecords.at matches the old record by coordinates and view and enters the lower group.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/group/enterGroup.ts, packages/editing/src/tools/select/pressRecords.ts
- size: design
- cause: press records keyed by position without press identity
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
