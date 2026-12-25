## Mounting the offered select tool leaves its outside-press binding without an action
- where: packages/editing/src/presets/tools.ts:23 (selectToolsOfferedPreset)
- scenario: Mount the offered select tool with `defaultTools={['select']}` and use the canvas's entered-group API to enter a group. Press empty canvas outside the group. The tool contributes `GROUP_LEAVE_PRESS_BINDING` targeting `group.leave`, but the offered preset only supplies the region and clear actions. The action is installed only by the separate `selectPreset`, so the press cannot leave the group as the select tool specifies.
- evidence: read
- severity: medium
- fix: packages/editing/src/presets/select.ts, packages/editing/src/tools/select/groupEntry.ts
- size: design
- cause: group entry contribution owned by a preset the offered tool does not include
- confidence: sure

## The select preset honors a picker override that a tools takeover promises to ignore
- where: packages/editing/src/presets/select.ts:20 (selectPreset)
- scenario: Pass `presets.pick`, a host-owned `ToolsApi` whose active tool leaves double-click unclaimed, and `selectTool.pickBest: () => null`. Double-click a visible group. The canvas declares that this override is ignored under a takeover, but the preset's surface contribution still calls it and declines group entry. The ordinary canvas hit should determine the group under these props.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas.tsx
- size: line
- cause: group entry uses the internal select picker options during takeover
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
