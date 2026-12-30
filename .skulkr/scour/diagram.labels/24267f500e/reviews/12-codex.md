## Distinct parallel edges can silently disappear
- where: packages/diagram/src/fromData.ts:197 (mainSpecs)
- scenario: Supply two A-to-B edges with the same explicit ID, ports and text but different authored waypoints. The generated comparison key matches and the second edge is silently discarded. The two routes draw differently, so reusing the explicit ID should raise the documented conflict.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge identity omits route geometry
- confidence: sure

## Lane headers can report the enclosing pool as the drop target
- where: packages/diagram/src/itemDropTarget.ts:78 (itemDropTargetAt)
- scenario: Drop an item on a lane's header where no body participant is hit. The lane is excluded as a parent at its header, so the fallback reports the pool or bare canvas as the target. The target should be the lane, with the container independently reporting who can hold the item.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit target falls back to the eligible parent
- confidence: likely

## One diagram can release another diagram's held-over image
- where: packages/diagram/src/imageRelease.ts:67 (releaseHeldImage)
- scenario: Two diagram views share URL image A. One swaps to B and is still drawing A as its fallback while B loads. The other unmounts and forgets A in the page-wide cache. The first view loses its decoded fallback while B is still loading, even though its own specs still need A.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: per-view release of a shared cache entry
- confidence: sure

## Edge labels inside a scrolled frame are hit at their unscrolled coordinates
- where: packages/diagram/src/labelPlace.ts:60 (labelPlaceOf)
- scenario: Put an edge and its label in a scrollable scene group and scroll it. The label is drawn in the shifted frame, while labelUnder tests the unscrolled document box and the drag uses the same stale pointer frame. Pressing the visible label can miss or pressing its old location can grab it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelDragLayer.ts
- size: design
- cause: document-only frame used for pointer geometry
- confidence: sure

## A parented label compares a world-space station to a parent-local path
- where: packages/diagram/src/label.ts:43 (labelDerivePose)
- scenario: Place an edge and a label under a group translated 100 units right. On a horizontal local route from 0 to 100, set the label's documented world near point to x=150. The derivation compares 150 to the local path and puts the label at the route's end instead of its midpoint.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelPlace.ts
- size: design
- cause: nearest-point query mixes coordinate frames
- confidence: sure

## Data layout omits authored route geometry from the graph
- where: packages/diagram/src/fromData.ts:80 (graphEdgeOf)
- scenario: Use the same edge with authored waypoints in diagramScene's custom layout and in buildGraph after loading the resulting scene. Both graphs mark it authored, but only the scene graph includes its waypoints. A planner consulting the existing routes to place other edges cannot see the authored bends during initial data layout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: data graph edge drops waypoints
- confidence: sure

## Carried-item preview retains a target or verdict after the scene changes
- where: packages/diagram/src/itemDrop.ts:128 (createItemDropAction)
- scenario: Pause over an accepting container while carrying an item, then lock the container through the host. The overlay still uses the last pointer move's accepted target and insertion bar. On release, the action recomputes the target and reports a different landing even though the pointer stayed still.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlay reads a pointer-event snapshot of scene eligibility
- confidence: sure

## The drop outline for a turned container traces its enclosing rectangle
- where: packages/diagram/src/itemDropTarget.ts:93 (outlineOf)
- scenario: Carry an item over the body of a rotated container. The parent check uses the container's inverse frame correctly, but the target overlay uses worldRectOf's axis-aligned bounds. The outline should follow the turned container the item would land in.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounding envelope substituted for rendered box
- confidence: sure

## Sideways edge labels reserve their unturned width and height
- where: packages/diagram/src/graph.ts:212 (buildGraph)
- scenario: A long, narrow edge label with a quarter-turn in its scene pose still follows layout. The graph reserves a wide, short slot from frame.box, while the drawn label is tall and narrow. Layout can leave excessive spacing in one axis and put another node in the label's drawn area on the other axis.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: room measured from the unturned box
- confidence: sure

## Item drops miss the visible part of a shape stretched by an affine transform
- where: packages/diagram/src/itemDropTarget.ts:74 (itemDropTargetAt)
- scenario: Stretch a shape horizontally by scaling its parent, then drop onto the visibly stretched part beyond its untransformed box. The target lookup uses bodyAt, which reverses rotation only. The drop reports a container or bare canvas where the visible shape should be the target.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connectTargets.ts
- size: function
- cause: target hit test ignores the pose's affine transform
- confidence: sure

## Files read

packages/diagram/src/fromData.ts
packages/diagram/src/graph.ts
packages/diagram/src/grid.ts
packages/diagram/src/headerClick.ts
packages/diagram/src/historySteps.ts
packages/diagram/src/icons.gen.ts
packages/diagram/src/icons.table.ts
packages/diagram/src/imageRelease.ts
packages/diagram/src/index.ts
packages/diagram/src/itemDrop.ts
packages/diagram/src/itemDropTarget.ts
packages/diagram/src/keyedIndex.ts
packages/diagram/src/label.ts
packages/diagram/src/labelCommands.ts
packages/diagram/src/labelDragLayer.ts
packages/diagram/src/labelPlace.ts
packages/diagram/src/labelTrait.ts

<!-- done: 10 findings, files read: 17 -->
