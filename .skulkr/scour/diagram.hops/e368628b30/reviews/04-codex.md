## A crossing at a lower connector's bend can lose its hop
- where: packages/diagram/src/hops/crossings.ts:127 (edgeHops)
- scenario: The lower connector runs through (0,-40), (0,0), (40,40), and the upper connector travels horizontally from (-40,0) to (40,0). The lower route passes from one side of the upper route to the other with ample clearance, but both segment tests reject their shared vertex. The upper connector should hop once at (0,0).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment endpoints treated as connector endpoints
- confidence: sure

## A single hop can draw on two runs of the same connector
- where: packages/diagram/src/hops/draw.ts:99 (withHops)
- scenario: An authored route loops back and retraces a stretch before exiting. A hop recorded for one traversal of the stretch is accepted on both traversals, even if only one has clearance from its bend or even if the stored hop was carried into the retrace by a route edit. A hop should be placed by its originating run. The same ambiguity occurs on distinct parallel runs within the half-unit acceptance threshold.
- evidence: read
- severity: low
- fix: packages/diagram/src/hops/crossings.ts, packages/diagram/src/hops/types.ts
- size: design
- cause: hop position does not identify the originating run
- confidence: sure

## Undoing an unlock can permanently restore a hop while jumps are off
- where: packages/diagram/src/hops/install.ts:114 (installHops)
- scenario: Enable jumps on two crossing connectors, lock the upper connector, then turn jumps off. Unlocking clears its stored hop and removes its ID from stale. Undo the unlock, restoring both its lock and its old hop. Unlock again. The off branch finds neither a doc-key change nor a stale ID and leaves the hop visible while the command is off.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: undo invalidates the route cache but leaves deferred writes out of sync
- confidence: sure

## Replacing connector data can discard a hop without moving the connector
- where: packages/diagram/src/hops/install.ts:128 (installHops)
- scenario: With jumps enabled, update the upper crossing connector with a fresh diagram trait holding the same ends and route and a changed style or metadata field. Omitting the derived hops from this replacement removes the visible jump. The pass sees the changed connector but skips it because the points match, and subsequent edits away from the crossing leave the jump missing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: matching routes are treated as proof that stored hops still match
- confidence: sure

## Deferred hop IDs can outlive deleted connectors
- where: packages/diagram/src/hops/install.ts:100 (installHops)
- scenario: Lock a connector that has hops and trigger a full recomputation while it is locked. Unlock it in an untracked edit, then delete it in a tracked edit while jumps remain on. The ID becomes unlocked or absent, but every enabled write is filtered through the current connector order, which excludes it. Repeating the sequence grows stale for the lifetime of the installation and adds work to subsequent incremental passes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale entries are removed only for IDs in a write result
- confidence: sure

## Reinstalling with jumps enabled can preserve missing or outdated hops
- where: packages/diagram/src/hops/install.ts:163 (installHops)
- scenario: Enable jumps, unmount the component that installs useHops, and move the lower connector away while the scene is still in use. Remount and make an unrelated edit. The upper connector still bows over empty space because the install records the new routes as if it had already computed hops for them. The first edit should reconcile the data without requiring an immediate write at install time.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache is initialized from routes with no corresponding hop calculation
- confidence: sure

## Spec hops ignore the composition used to place nested endpoints
- where: packages/diagram/src/hops/specHops.ts:21 (createSpecHops)
- scenario: Build specs with diagramScene's composition option for a scene with translation-only child frames, and put a connector endpoint inside a rotated cluster. Run createSpecHops before loading the specs into that scene. The hop pass rotates the child's location with the default rigid composition, while the scene only translates it. A real crossing can therefore be missed, or a hop can be stored at a point the drawn connector never visits.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: spec world poses always use the default composition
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
