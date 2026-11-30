# Findings: editing.actions

## Clone behaviors see `draggedIds` that are not keys of `origin`/`current` when a root is an envelope
- where: packages/editing/src/actions/clone/behaviors.ts:36 (startCloneBehaviors)
- scenario: Alt-drag a selected derived-pose group (envelope) with a clone behavior that reads `ctx.origin.get(ctx.draggedIds[0])` (the pattern move behaviors use, e.g. a grid-rounding behavior or `clampMove`). `draggedIds` is `rootsAmong(...)` (the envelope id) while `origin`/`current` are keyed by `translateTargets(...)` (the envelope's children, since the envelope carries no stored pose). The behavior finds no origin for the dragged id and silently does nothing (or skips it in a bounds loop), so the clone ignores the clamp/snap. `draggedIds` should name the ids `origin` holds, as move's gesture context does.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/behaviors.ts, packages/editing/src/actions/clone/action.ts
- size: line
- cause: draggedIds from roots, origin from translate targets
- confidence: likely

## Clone and rotate hand behaviors world-space `origin` poses alongside `frames`, which treats them as stored
- where: packages/editing/src/actions/clone/behaviors.ts:39 (startCloneBehaviors); packages/editing/src/actions/rotate/session.ts:111 (buildGestureContext)
- scenario: a node nested under a container whose pose is a frame (a transformed group), cloned or rotated with a behavior that calls `ctx.frames.toWorld(id, ctx.origin.get(id))`, as `clampMove` and `snapBackOrDelete` do. `GestureFrames.toWorld` takes "`pose`, as `id` stores it", but clone's `origin` is `frame.world(id)` carried into the edited plane, and rotate's is `o.world`. The parent's transform is applied twice, so the behavior measures the node at the wrong place and clamps or snaps it wrongly. Move's context keeps stored poses in `origin` for the same `frames`.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/behaviors.ts, packages/editing/src/actions/rotate/session.ts
- size: function
- cause: origin is world, frames contract expects stored
- confidence: likely

## Pathfinder actions stay enabled with a locked operand
- where: packages/editing/src/actions/pathfinder/action.tsx:84 (makePathfinderAction enabled)
- scenario: select a locked shape and an unlocked one, open the Pathfinder menu. `enabled` answers `true` (it only counts operands), so Unite is offered; on run, `applyBooleanOp` removes/rewrites the locked operand, which the scene's lock guard refuses, so the click does nothing or fails. Delete, Make Boolean Group, flip/align/distribute (through `opsAnswer`) all answer `Locked` for the same selection under the 2026-11-09 ruling; this family answers it a second way. Nothing in `packages/editing/src/booleans` checks locks.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/pathfinder/action.tsx
- size: function
- cause: missing lock check in enabled
- confidence: likely

## `makeBooleanGroupAction.enabled` mints a node id on every poll
- where: packages/editing/src/actions/pathfinder/booleanGroupAction.ts:57 (booleanGroupOps, via enabled at :103)
- scenario: a menu or toolbar re-evaluates `enabled` on every selection change; each call runs `booleanGroupOps`, which calls `scene.mintId()`. An `enabled` query advances the scene's id source, so the id the eventual commit gets depends on how many times the UI polled, and a counter-based minter burns ids with nothing inserted. `enabled` should not have the effect; mint only on commit.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/pathfinder/booleanGroupAction.ts
- size: function
- cause: id minted in a query path
- confidence: likely

## Files read
packages/editing/src/actions/align/action.tsx
packages/editing/src/actions/align/align.ts
packages/editing/src/actions/align/index.ts
packages/editing/src/actions/clipboard/action.ts
packages/editing/src/actions/clone/action.ts
packages/editing/src/actions/clone/behaviors.ts
packages/editing/src/actions/delete/delete.ts
packages/editing/src/actions/derivedBox.ts
packages/editing/src/actions/distribute/action.tsx
packages/editing/src/actions/distribute/distribute.ts
packages/editing/src/actions/distribute/index.ts
packages/editing/src/actions/distribute/plan.ts
packages/editing/src/actions/flip/action.ts
packages/editing/src/actions/flip/helpers.ts
packages/editing/src/actions/group/enterGroup.ts
packages/editing/src/actions/lassoSelect/action.ts
packages/editing/src/actions/lassoSelect/behaviors/selectFromLasso.ts
packages/editing/src/actions/lassoSelect/index.ts
packages/editing/src/actions/lassoSelect/options.ts
packages/editing/src/actions/lockedWrites.ts
packages/editing/src/actions/pathfinder/action.tsx
packages/editing/src/actions/pathfinder/booleanGroupAction.ts
packages/editing/src/actions/pathfinder/keymap.ts
packages/editing/src/actions/reorder/reorder.ts
packages/editing/src/actions/rotate/action.ts
packages/editing/src/actions/rotate/commit.ts
packages/editing/src/actions/rotate/frame.ts
packages/editing/src/actions/rotate/replay.ts
packages/editing/src/actions/rotate/session.ts
packages/editing/src/actions/select/areaSelect.ts
packages/editing/src/actions/select/clearSelection.ts
packages/editing/src/actions/swap/action.ts
packages/editing/src/actions/swap/swapOps.ts
packages/editing/src/actions/transformAgain/action.ts
packages/editing/src/actions/transformAgain/transformSelection.ts

<!-- done: 4 findings, files read: 35 -->
