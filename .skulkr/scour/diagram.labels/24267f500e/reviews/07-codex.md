## Data layout treats hand-routed edges as layout-owned
- where: packages/diagram/src/fromData.ts:73 (graphEdgeOf)
- scenario: Give a data edge explicit waypoints and pass a layout that checks GraphEdge.authored or reads its current waypoints. The initial graph supplies neither field, while buildGraph on the resulting scene marks the route authored and supplies its stops. The same edge therefore gives a layout different routing information at creation and on relayout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the data-to-graph conversion forwards ports and label room only
- confidence: sure

## Edges ranked against containers reserve room for a label that cannot use it
- where: packages/diagram/src/fromData.ts:301 (layOut)
- scenario: Connect a child in a boxed container to an outside node and give the edge a long default-position label. The graph edge ranks against the container and carries the label room to layered layout, but mainSpecs discards the entire resulting route and label station for this edge. The real wire can pass away from the space reserved for its label.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint remapping preserves label room while discarding the station it produces
- confidence: sure

## Cyclic parent references hang buildGraph
- where: packages/diagram/src/graph.ts:276 (outermostRegions)
- scenario: A caller implements the exported GraphSource directly from node records with A.parent = B and B.parent = A. Both records satisfy GraphNodeLike. The first ancestry walk alternates between A and B forever. The graph reader should terminate and reject or cut the cycle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the ancestry walk has no visited set
- confidence: sure

## A rotated node's header is tested as a horizontal strip
- where: packages/diagram/src/headerClick.ts:11 (onHeaderBand)
- scenario: Rotate a node with a header by 90 degrees and click the middle of the visible header. The painted header runs vertically, but the callback only fires in a horizontal strip along the top of the rotated node's world AABB. A click on the body in that strip can fire the callback instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the header test uses an axis-aligned world envelope instead of the node's frame
- confidence: sure

## Dropping over a pool header reports bare canvas
- where: packages/diagram/src/itemDropTarget.ts:62 (itemDropTargetAt)
- scenario: Drag a palette item over the header of a top-level pool. The pool cannot be the insertion parent, which is correct, but the resolver also discards the pool as a hit target. The host receives target null and container null, the same as a drop on blank canvas, so it cannot distinguish the pool header in canDropItem or onDropItem.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the geometric region hit is replaced by the admissible insertion parent
- confidence: sure

## Bare-canvas drop refusals lose their explanation
- where: packages/diagram/src/itemDrop.ts:114 (createItemDropAction)
- scenario: Have canDropItem return a reason such as “Drop on a container” when the pointer is over blank canvas. The action refuses the commit but returns from overlay before rendering the reason because the target is null. This is the place where the instruction would guide the user to a valid target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the reason overlay is gated on the existence of a target outline
- confidence: sure

## Releasing a slot image can permanently blank another view
- where: packages/diagram/src/imageRelease.ts:69 (useReleasedImages)
- scenario: Give two DiagramViews the same bitmapSrc(bitmap) as a slot image, then change the slot in one view and let its replacement finish. The departing view calls releaseImage, which retires the global bitmap name. The other view still holds that same src string, but the renderer cannot reload a retired runtime bitmap name. The same ownership problem occurs when one view unmounts.
- evidence: read
- severity: medium
- fix: packages/diagram/src/releaseOnUnmount.ts
- size: design
- cause: per-view tracking releases globally shared image names
- confidence: sure

## Live layout reserves label space for avoid routes
- where: packages/diagram/src/graph.ts:188 (buildGraph)
- scenario: Lay out a diagram whose avoid-routed edge has a long middle label, then run the same layered layout against the scene. Initial diagramScene layout skips the room for an avoid edge. buildGraph adds it because the edge has no authored stops, although routeWrites still cannot write the route or label station. The second layout can leave extra rank space for a station that never takes effect.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: label room uses route ownership instead of route writability
- confidence: sure

## A locked label takes the only layout station on its edge
- where: packages/diagram/src/graph.ts:198 (buildGraph)
- scenario: Add two middle labels to the same edge and lock the first in render order. The graph chooses that label's dimensions and id, and routeWrites then skips it because it is locked. The second label is editable but can never use the station, and layout can reserve space based on a label that never moves into it.
- evidence: read
- severity: low
- fix: packages/diagram/src/layoutAction.ts, packages/diagram/src/routeWrites.ts
- size: design
- cause: station candidate selection ignores edit eligibility
- confidence: sure

## Label hit boxes use parent-local coordinates
- where: packages/diagram/src/labelDragLayer.ts:103 (shownLabels)
- scenario: Put an edge label in a group translated 200 units to the right using a composing scene. Core gives the label's derived pose in its parent frame, and the label is painted with the group transform. The affordance and labelUnder use the parent-local box as world coordinates, so pressing the painted label misses and pressing the old location can grab it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/moveLabelAction.ts
- size: function
- cause: document-local pose is indexed without composing ancestor frames
- confidence: sure

## A locked top label lets a press drag a covered label
- where: packages/diagram/src/labelDragLayer.ts:140 (draggableAt)
- scenario: Place opaque labels from two crossing edges on the same box and lock the label drawn on top. The edit-label hit test sees the top locked label, but the drag hit test filters it out before choosing a region. Dragging the visible locked label can move the covered label instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag eligibility is filtered before resolving visual precedence
- confidence: sure

## Unordered-container drop indices can skip an earlier member
- where: packages/diagram/src/itemDropTarget.ts:43 (placeAmong)
- scenario: A free-position container holds a tall member A at x=100, y=0, height=200 and a short member B at x=0, y=80, height=30. Drop at x=10, y=120. Reading order puts A before B, but the predicate counts B and omits A, returning index 1. Inserting at index 1 goes before B even though the pointer is below B's entire box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent rectangle tests are counted as though they form a prefix of reading order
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
packages/diagram/src/labelTrait.ts

<!-- done: 12 findings, files read: 16 -->
