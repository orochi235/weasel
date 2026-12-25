## The standalone select tool binds a group exit action its preset never installs
- where: packages/editing/src/presets/tools.ts:23 (selectToolsOfferedPreset)
- scenario: Mount the offered select tool with `defaultTools={['select']}` and pass a controlled `enteredGroup` whose current group was entered from an editor's layer tree. Press outside the group with the select tool active. Its pointer-down binding names `group.leave`, but that action is installed only by `selectPreset`, so the press cannot leave the group and picking stays scoped to it.
- evidence: read
- severity: medium
- fix: packages/editing/src/presets/select.ts, packages/editing/src/tools/select/groupEntry.ts
- size: design
- cause: tool binding and action registration live in different preset branches
- confidence: sure

## Clicking out of an entered group in a secondary view tests the primary view's bounds
- where: packages/editing/src/presets/select.ts:26 (selectPreset.build)
- scenario: Use two cameras with different offsets and enter a group on a parallax layer in the secondary view. Press empty space just inside its displayed box. Group picking uses the routed camera, but the leave action compares that press's world point with the box projected using the primary camera. When those boxes are disjoint, the press leaves the group even though it fell inside the secondary view's box. The reverse mismatch can also prevent a press outside from leaving.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/group/enterGroup.ts, packages/core/src/canvas/SceneCanvas/presetBuild.ts
- size: design
- cause: group bounds callback drops routed view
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
