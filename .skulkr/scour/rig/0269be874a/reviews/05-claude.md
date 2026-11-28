## Tool overlays keep the first `subscribe` option forever; a later one never repaints them
- where: packages/rig/src/bone/useBoneTool.ts:63 (env.listen), packages/rig/src/weight/useWeightTool.ts:58 (overlay listen)
- scenario: the overlay layer subscribes once, and `listen` reads `opts.current.subscribe` at that moment. The overlay memo does not depend on `options.subscribe`, so when a caller passes a different `subscribe` (it swaps the selection store, or `useRigTools` gets a new source), the layer stays subscribed to the old source. Changes the new source reports never repaint the bone/weight overlays, and the old subscription is never released. The listener should forward through the latest `subscribe`, or the overlay should resubscribe when it changes.
- evidence: read
- severity: low
- fix: packages/rig/src/bone/useBoneTool.ts, packages/rig/src/weight/useWeightTool.ts
- size: function
- cause: option read once at subscribe time
- confidence: likely

## A bone drag released where it started still commits a "Move joint" undo entry
- where: packages/rig/src/bone/boneActions.ts:101 (shapeAction onEnd)
- scenario: drag a joint away, then back to exactly where it started, and release. `env.shown()` is a skeleton equal to the original, and `commitSkeleton` writes `setData` with unchanged content. The result is an undo entry that does nothing. A `hit !== null` commit should be skipped when the joint's final position equals `from`.
- evidence: read
- severity: low
- size: line
- cause: no unchanged check before commit
- confidence: likely

## Removing joints strips skins and `joint` bindings inside nested rig nodes too
- where: packages/rig/src/bone/boneActions.ts:52 (commitSkeleton strip)
- scenario: a rig node has a descendant rig node with its own `data.skeleton`, and both skeletons use a joint name (for example `joint-1`). Deleting that joint in the outer rig recurses through every descendant, so it also drops the inner paths' weights and `joint` bindings for the inner rig's `joint-1`. The walk should stop at a descendant that carries its own skeleton. `weighedPaths` (packages/rig/src/weight/weightActions.ts:49) walks the same way, so the outer rig's weight brush also paints the inner rig's paths.
- evidence: read
- severity: low
- fix: packages/rig/src/bone/boneActions.ts, packages/rig/src/weight/weightActions.ts
- size: function
- cause: descendant walk ignores nested rigs
- confidence: likely

## Files read
packages/rig/src/actionParamSchema.ts
packages/rig/src/bone/boneActions.ts
packages/rig/src/bone/boneOverlay.ts
packages/rig/src/bone/placedRig.ts
packages/rig/src/bone/rigEditState.ts
packages/rig/src/bone/useBoneTool.ts
packages/rig/src/icons.gen.ts
packages/rig/src/icons.table.ts
packages/rig/src/index.ts
packages/rig/src/kitSettings.ts
packages/rig/src/pbt.fixture.ts
packages/rig/src/toolSets.ts
packages/rig/src/useRigTools.ts
packages/rig/src/weight/useWeightTool.ts
packages/rig/src/weight/weightActions.ts
packages/rig/src/weight/weightOverlay.ts

<!-- done: 3 findings, files read: 16 -->
