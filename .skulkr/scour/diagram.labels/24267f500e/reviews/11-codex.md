## Data diagrams drop explicitly named empty-string ports
- where: packages/diagram/src/fromData.ts:81 (graphEdgeOf)
- scenario: Give a node a port with id `''` and an edge `fromPort: ''`. The edge ID explicitly distinguishes this from an unnamed endpoint, but the initial layout gets an unnamed endpoint. The data drawing path drops the same port in `endOf`, so the edge can leave from a different side.
- evidence: read
- severity: low
- fix: packages/diagram/src/dataEdges.ts
- size: function
- cause: truthiness checks on port ids
- confidence: sure

## Removing an image in one view can erase another view's loading fallback
- where: packages/diagram/src/imageRelease.ts:86 (useReleasedImages)
- scenario: Two DiagramViews show the same decoded URL A. The second switches to a slow URL B and holds A as its previous picture. Remove A from the first view while B is loading. The first view deletes A from the shared cache even though the second still needs it. The second view's painter only reads an existing bitmap for the previous picture, so it can go blank until B loads.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: each view releases globally shared image sources independently
- confidence: sure

## Item drops miss the visible parts of scaled or skewed shapes
- where: packages/diagram/src/itemDropTarget.ts:74 (itemDropTargetAt)
- scenario: Give a rectangular body a 2x horizontal transform and release an external palette item on the visible portion beyond its untransformed width. The body search undoes rotation only, so the callback receives the containing region or null instead of the shape under the pointer. A drop rule for that shape consequently never runs.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connectTargets.ts
- size: function
- cause: body picking ignores the affine part of the pose
- confidence: sure

## Item drop outlines use the enclosing rectangle of rotated containers
- where: packages/diagram/src/itemDropTarget.ts:95 (outlineOf)
- scenario: Rotate a container by 45 degrees and drag a palette item over its center. The preview marks the four corners of its world-axis-aligned bounds, putting the drop outline outside the container's actual edges.
- evidence: read
- severity: low
- fix:
- size: function
- cause: region outline built from a world AABB
- confidence: sure

## A label drag keeps editing against the old edge after the label is reattached
- where: packages/diagram/src/labelPlace.ts:55 (labelPlaceOf)
- scenario: Start dragging a label on edge A. Before releasing it, update its dependsOn to edge B and leave A in the scene. The move action asks for the current label pose on B but labelPlaceOf returns A's path because it only checks that A still exists. The final fraction and offset are computed against A and written to a label now drawn on B.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: captured edge id is never checked against current dependencies
- confidence: sure

## Reorderable item drops use the world axis instead of the container's axis
- where: packages/diagram/src/itemDropTarget.ts:53 (placeAmong)
- scenario: Put two members of an x-ordered container side by side and rotate the container 180 degrees. The member that comes first in the container now has the greater world x, so a drop before it in the container's frame reports the last insertion index. The insertion bar also stays aligned to the world axes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world AABBs sorted and queried as local insertion slots
- confidence: sure

## Locked shapes disappear from item drop reports
- where: packages/diagram/src/itemDropTarget.ts:74 (itemDropTargetAt)
- scenario: Drag a palette item over a locked shape on the top level. The body picker skips locked nodes through its port eligibility rule, so both `target` and `container` are null. A host using `canDrop` to reject dropping on locked shapes receives the same target as a drop on empty canvas.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connectTargets.ts
- size: function
- cause: drop target reporting uses connection eligibility
- confidence: sure

## Scrolling a container leaves its label drag targets behind
- where: packages/diagram/src/labelPlace.ts:60 (labelPlaceOf)
- scenario: In a scene with a scrollable container, parent an edge label under the container and scroll its content. The canvas paints the label at the scrolled pose, while labelUnder and the drag affordance test the unscrolled document box. A press on the visible label can miss it and a press at its old position can find it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelDragLayer.ts, packages/diagram/src/moveLabelAction.ts
- size: function
- cause: document coordinates used for visual hit testing
- confidence: sure

## A grouped label interprets its world-space near point in its parent's frame
- where: packages/diagram/src/label.ts:43 (labelDerivePose)
- scenario: A translated group starts at world x=300 and holds an edge running horizontally from world x=300 to x=400 and a label with `at: { near: { x: 350, y: 0 } }`. The label derivation receives the route rebased into x=0 through x=100, then looks for local x=350. It stations the label at the end of the edge instead of the requested world midpoint.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelTrait.ts, packages/diagram/src/routeWrites.ts
- size: design
- cause: world-space station compared against a rebased path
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

<!-- done: 9 findings, files read: 17 -->
