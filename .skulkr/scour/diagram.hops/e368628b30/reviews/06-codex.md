## A hop can draw twice on neighboring runs of a connector
- where: packages/diagram/src/hops/draw.ts:58 (placedOn)
- scenario: An orthogonal route doubles back on two horizontal runs 0.4 world units apart. A lower connector crosses the first run far from its ends, then turns between the two runs and continues past the end of the upper connector. The resulting hop fits longitudinally on both runs and passes the 0.5-unit transverse tolerance on both. Only the crossed run should bow.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent tolerance matching on every segment
- confidence: sure

## A connector crossing through a bend of the lower connector gets no hop
- where: packages/diagram/src/hops/crossings.ts:32 (properCrossing)
- scenario: The lower connector runs from (-20,-20) to (0,0) to (0,20), and the higher connector runs horizontally from (-30,0) to (30,0), with radius 5. The lower route passes from one side of the higher route to the other, but both lower segments meet at an endpoint and the crossing is discarded. Only a touch or insufficient clearance on the hopping run should prevent the hop in this case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment endpoint rejection conflates touches and crossings
- confidence: sure

## Undoing an unlock loses the pending hop clear
- where: packages/diagram/src/hops/install.ts:171 (installHops subscription)
- scenario: Enable jumps, lock a connector carrying a hop, disable jumps, and unlock the connector. The unlock clears its hops and deletes its stale entry. Undo the unlock to restore both the lock and the stored hops, then unlock again. The replay invalidates held routes but never restores the stale entry, so the second unlock leaves the hop visible with jumps off.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: history invalidation omits deferred writes
- confidence: sure

## Deleted connectors can stay in the deferred hop set indefinitely
- where: packages/diagram/src/hops/install.ts:146 (pass)
- scenario: Enable jumps, lock a layer, then change the hop radius so connectors on that layer enter the stale set. Delete the layer and its contents through a document replacement or replay, then keep editing with jumps enabled. Removed ids are no longer locked, but edgeHops emits only ids in the current order, so write never deletes their stale entries. Repeating this with new ids grows the set and makes subsequent edits revisit dead ids.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale set only retires ids that get a write
- confidence: sure

## Spec hops can put the bridge on the connector drawn underneath
- where: packages/diagram/src/hops/specHops.ts:38 (createSpecHops)
- scenario: Give DiagramView specs in the order group, root connector A, connector B parented to the group, with A and B crossing on the same layer. Spec hops put a bridge on B because B comes later in the array. Scene render order traverses the group and B before A, so A is the upper connector and should carry the bridge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spec array order substitutes for scene render order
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

<!-- done: 5 findings, files read: 10 -->
