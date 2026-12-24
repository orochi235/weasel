## Undoing an unlock can strand a visible jump while jumps are off
- where: packages/diagram/src/hops/install.ts:114 (pass)
- scenario: Enable jumps on two crossing connectors, lock the upper one, disable jumps, and unlock the upper one so its stored jump is cleared. Undo the unlock, restoring the lock and the stored jump, then unlock again via a fresh edit → the first unlock already removed the ID from the pass's deferred set. The second unlock leaves the stored jump visible while the setting is off.
- evidence: read
- severity: medium
- size: function
- cause: replay invalidates routes but leaves the deferred set out of sync
- confidence: sure

## Departing or reordered children can leave jumps on an obsolete route
- where: packages/diagram/src/hops/sceneEdges.ts:61 (movesWith)
- scenario: Attach a connector to a group whose pose derives from the first child, as in the hop follower's container fixture. Reparent that first child out of the group while a second child remains at a different position → the connector reroutes to the second child's pose, but the pass checks only the group's current children, so neither the connector's cached route nor jumps on neighboring connectors are refreshed. Reordering the two children in place also changes the first child, but that edit only supplies a reordered ID.
- evidence: read
- severity: medium
- fix: packages/diagram/src/hops/install.ts, packages/diagram/src/editSummary.ts, packages/core/src/core/scene/editPass.ts
- size: design
- cause: route invalidation lacks former parent and child order changes
- confidence: sure

## A single stored jump can draw on two neighboring runs
- where: packages/diagram/src/hops/draw.ts:99 (withHops)
- scenario: Use a hairpin route from (0,0) to (100,0) to (100,0.4) to (0,0.4), with a radius-5 jump centered at (50,0) on the outgoing run. The preview or saved path draws the jump on the return run too because both runs pass the distance tolerance and each places the same jump independently.
- evidence: read
- severity: low
- size: function
- cause: placement matches each segment independently
- confidence: sure

## A connector crossing exactly through a lower connector's bend can lose its jump
- where: packages/diagram/src/hops/crossings.ts:41 (properCrossing)
- scenario: Put a lower connector through (-30,-20), (0,0), (30,-20), and an upper connector straight from (0,-40) to (0,40), with radius 5. The lower route passes from one side of the upper run to the other and both connectors' endpoints are clear, but the intersection lands at the end of each lower segment and is discarded twice. A small horizontal move of the upper run produces the jump.
- evidence: read
- severity: medium
- size: function
- cause: segment endpoint exclusion treats internal crossings like touches
- confidence: sure

## Data-backed jumps can go on the connector drawn underneath
- where: packages/diagram/src/hops/specHops.ts:38 (createSpecHops)
- scenario: Pass DiagramView specs containing a root group G, a root connector A, then a crossing connector B parented to G, in that array order. The scene walks G and B before the next root A, but the spec pass gives B a jump over A because it follows flat spec order. The upper connector A should jump over B, as the live pass would do for the same tree.
- evidence: read
- severity: medium
- size: function
- cause: flat spec order differs from tree render order
- confidence: sure

## The live pass routes custom connectors with scene-wide options
- where: packages/diagram/src/hops/sceneEdges.ts:40 (edgePolylines)
- scenario: Register an edgeDerivePath with a custom router, as the connection API documents, and use it on an edge alongside edges using the built-in derive path. If the custom router bends around a second edge that its straight fallback would cross, installHops(scene) computes a crossing on the fallback; the other edge can then bow over empty space. A single scene-wide option set also cannot reproduce two registered derive paths that use different standoffs or different implementations under the same router key.
- evidence: read
- severity: medium
- size: function
- cause: hop routing ignores the edge's registered derive-path options
- confidence: sure

## An untracked switch-off leaves jumps even after the next tracked edit
- where: packages/diagram/src/hops/install.ts:114 (pass)
- scenario: Turn jumps on for crossing unlocked connectors, then clear the document key inside scene.untracked, for example when applying a host update without creating a history entry. The next tracked edit sees the setting off but has no key change in its summary and no deferred IDs. It leaves old jumps visible even when moving only the lower connector away from the crossing.
- evidence: read
- severity: medium
- size: function
- cause: the off branch requires a tracked key change to clear ordinary stored hops
- confidence: sure

## Files read

packages/diagram/src/hops/crossings.ts
packages/diagram/src/hops/draw.ts
packages/diagram/src/hops/follower.ts
packages/diagram/src/hops/hops.bench.ts
packages/diagram/src/hops/hopsAction.ts
packages/diagram/src/hops/install.ts
packages/diagram/src/hops/sceneEdges.ts
packages/diagram/src/hops/specHops.ts
packages/diagram/src/hops/types.ts
packages/diagram/src/hops/useHops.ts

<!-- done: 7 findings, files read: 10 -->
