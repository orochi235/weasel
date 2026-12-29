## Cluster reorder can pick a sibling that the press did not select
- where: packages/diagram/src/effect/clusterOrder.ts:97 (clusterSlotsAt)
- scenario: Give a contiguous cluster and a noncontiguous sibling overlapping title grips, with the noncontiguous sibling earlier in the drawn order. A press in the overlap selects the contiguous cluster in clusterAt, then the reorder action scans the slots and picks the earlier sibling. The drag previews that sibling and cannot commit because clusterMove rejects its split run. The drag should pick the eligible cluster the press selected.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selected cluster omitted from ReorderSlots.picked
- confidence: sure

## Moving two clusters together leaves their connecting wire's waypoints behind
- where: packages/diagram/src/effect/clusterHandlers.ts:46 (dragEdit)
- scenario: In the nodeGraph editor, connect a stage in one cluster to a stage in another, add a waypoint, then select both clusters and drag them by the same offset. Both stages move, but each moveCluster call only translates routes whose two ends are inside that one cluster. The waypoint stays at its old world coordinate and distorts the route. The two endpoints and waypoint should translate together, as the shared waypointFollower does for this case in waypoint.scene.test.ts.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/clusterEdit.ts
- size: function
- cause: route ownership is computed per cluster instead of from the drag's combined motion
- confidence: sure

## A wire ID can collide with a generated cluster title ID
- where: packages/diagram/src/effect/draw.ts:148 (drawableWires)
- scenario: Load a saved effect document with cluster `filters` and a connected wire whose explicit ID is `filters/title`. The nodeGraph editor generates that ID for the container header. drawableWires preserves the wire ID, and diagramScene throws on the duplicate spec ID. A labeled cluster produces the equivalent collision with `filters/label` under the looks that render clusters directly. The wire should receive a fallback scene ID so the editor can open the document.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/check.ts
- size: function
- cause: wire ID collision checks cover declared IDs only
- confidence: sure

## Compact drops the only authored label on a merged connection
- where: packages/diagram/src/effect/compact.ts:72 (compact)
- scenario: Connect an image output and a numeric control output from one stage to another. Name the control wire `Wet amount` and leave the image wire unlabeled. Compact correctly uses the image wire's style for the merged line, but it also takes the label exclusively from that wire, so the connection has no text. The single authored label can be kept on the merged line.
- evidence: read
- severity: low
- fix:
- size: line
- cause: style representative also decides the label
- confidence: sure

## The document reader accepts nonfinite stage positions from saved files
- where: packages/diagram/src/effect/docShape.ts:47 (vec2)
- scenario: Open a pipeline file whose saved position for stage `mix` has `x: {"__num":"Infinity"}, y: 80`. The chart app's pipelineFromSaved calls decodeSnapshot, which produces Infinity, and readEffectDoc accepts it. The nodeGraph editor pins the stage at that position, where it cannot be drawn as a finite box. The reader should reject the coordinate and identify `doc.places.mix.x`. The same point validator admits nonfinite waypoint and label anchor coordinates.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: coordinate checks test the number type without checking finiteness
- confidence: sure

## Confirming an untouched rename field can undo a newer title
- where: packages/diagram/src/effect/clusterTitle.tsx:44 (useClusterTitle)
- scenario: Open the rename field for a cluster titled `Filters`. While the field is open, the controlled EffectEditor receives a replacement document that names the same cluster `Effects`. In nodeGraph the overlay's target and key stay the same, so the field retains `Filters` in its local state. Press Enter without editing. The completion callback compares the retained text to the new title and writes `Filters` back. Confirming an untouched field should leave the newer title in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: completion compares a retained draft against a changing baseline
- confidence: sure

## Files read

packages/diagram/src/effect/clusterHandlers.ts
packages/diagram/src/effect/clusterOrder.ts
packages/diagram/src/effect/clusterTitle.tsx
packages/diagram/src/effect/compact.ts
packages/diagram/src/effect/docShape.ts
packages/diagram/src/effect/draw.ts

<!-- done: 6 findings, files read: 6 -->
