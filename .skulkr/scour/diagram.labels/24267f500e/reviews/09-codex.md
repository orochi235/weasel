## A per-edge middle placement drops the diagram's label offset
- where: packages/diagram/src/fromData.ts:68 (labelRoomOf)
- scenario: Set the diagram's labelPlacement to { at: 'mid', offset: 20 } and give one labeled edge { at: 'mid' }. DataEdge documents that the edge falls back to the diagram offset in this case. Layout reserves room for an offset of zero and the rendered label centers on the wire instead of clearing it by 20 units.
- evidence: read
- severity: medium
- fix: packages/diagram/src/dataEdges.ts
- size: function
- cause: whole placement objects are selected before resolving the offset
- confidence: sure

## Palette drops miss the stretched part of an affine-transformed body
- where: packages/diagram/src/itemDropTarget.ts:74 (itemDropTargetAt)
- scenario: Stretch a 100-unit-wide rectangular body horizontally by a factor of two about its center, then drop a palette item on the visibly painted strip outside its original width. The target lookup calls bodyAt, which undoes rotation only, and reports bare canvas or an underlying target instead of the stretched body.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connectTargets.ts
- size: function
- cause: the body hit test ignores the affine transform
- confidence: sure

## Palette drops on a lane header report the pool
- where: packages/diagram/src/itemDropTarget.ts:78 (itemDropTargetAt)
- scenario: Drop a palette item on the visible header of a lane inside a pool. The lane is omitted from participants and diagramDropParentAt rejects its header as a landing body, so the reported target is the enclosing pool when its body hits. The target should identify the lane even though the lane's header cannot hold the item.
- evidence: read
- severity: medium
- size: function
- cause: the admission lookup doubles as the lane hit test
- confidence: sure

## Rotated containers get an axis-aligned drop outline
- where: packages/diagram/src/itemDropTarget.ts:97 (outlineOf)
- scenario: Rotate a rectangular container by 45 degrees and hover a palette item inside it. The preview draws a larger axis-aligned rectangle around the rotated container because worldRectOf returns its drawn AABB. The outline should follow its painted perimeter, including for a refused target.
- evidence: read
- severity: medium
- size: function
- cause: container highlights use bounding extents as outline vertices
- confidence: sure

## Removing one view can erase the image another view is still using as a stand-in
- where: packages/diagram/src/imageRelease.ts:68 (releaseHeldImage)
- scenario: Two DiagramViews display the same decoded URL. One switches its slot to a slow-loading image and holds the old picture as previous. Remove the other view while the replacement is loading. Its cleanup releases the shared URL, and the first view loses its stand-in. The painter uses standInImageBitmap for previous, which only reads an existing decode, so its next draw cannot reload the old picture.
- evidence: read
- severity: medium
- size: design
- cause: per-view cleanup releases a page-wide cache entry without tracking its other users
- confidence: sure

## Journal undo leaves diagram edit passes with their pre-undo state
- where: packages/diagram/src/historySteps.ts:7 (afterHistoryStep)
- scenario: Start with an avoid connector that already has stored routing bends. Open a scene history journal, move a shape into that route, undo inside the journal, then repeat the same move. The journal publishes its undo on its own observer while afterHistoryStep watches the base history. Undo restores the old route but leaves the router's obstacle snapshot at the first move's result. On the repeated move the obstacle diff is empty and the connector already has bends, so the router can leave the restored route passing through the shape.
- evidence: read
- severity: medium
- size: design
- cause: the helper subscribes only to the base history's step stream
- confidence: sure

## A destination end label on a page-split edge appears on the source page
- where: packages/diagram/src/label.ts:43 (labelDerivePose)
- scenario: Use diagramScene with endpoints on different pages and endLabels.to set. The edge derives a two-subpath route, with its destination port at the end of the second stub. labelDerivePose sends both end labels through labelCenter, which always stations on subpath zero, putting the destination text at the tip of the source stub instead of beside the destination node.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labels/station.ts
- size: function
- cause: the end station is evaluated on the first subpath of a split route
- confidence: sure

## World-space near points are interpreted in the label parent's coordinates
- where: packages/diagram/src/label.ts:43 (labelDerivePose)
- scenario: Put a label in a translated group, as the grouped label test does, and give it an authored near point on a long edge. Core rebases the dependency path into the label parent's frame, but labelDerivePose compares the original world point with that rebased path. A group translated 100 units along a horizontal wire shifts the selected station 100 units from the requested point, or clamps it to an end.
- evidence: read
- severity: medium
- size: design
- cause: the route is rebased and the stored world-space station is left in its original frame
- confidence: sure

## Scrolling a container leaves edge label drag hits at the document position
- where: packages/diagram/src/labelPlace.ts:60 (labelPlaceOf)
- scenario: Put an edge label in a group inside a scrollable container. Scroll until the label's painted box no longer overlaps its unscrolled box, then press the label. The drag layer tests the document world box returned by labelPlaceOf, which excludes scroll offsets, so a press on the visible text misses. Updating the scene's hit index alone would still rebuild the unscrolled box.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelDragLayer.ts, packages/diagram/src/moveLabelAction.ts
- size: design
- cause: the visual hit test and pointer conversion use the document frame
- confidence: sure

## Palette drop previews ignore the canvas's insertion admission rule
- where: packages/diagram/src/itemDrop.ts:112 (createItemDropAction)
- scenario: In DiagramView, supply canReparent that refuses an insert into a full container. Stencil insertion asks the installed canDropInto dep, but the default palette carry computes the holder with diagramDropParentAt's fallback. It reports the full container and an insertion index where the canvas's own shape insertion would choose an eligible enclosing container or the top level.
- evidence: read
- severity: medium
- fix: packages/diagram/src/itemDropTarget.ts
- size: function
- cause: the default landing lookup omits the canvas's admission dependency
- confidence: sure

## Layout reserves label space beside the undrawn span of a split connector
- where: packages/diagram/src/graph.ts:365 (layoutRoomsLabelOf)
- scenario: Lay out a paged scene with a labeled connector between pinned nodes on two pages and an ordinary node near the middle rank. buildGraph gives a split connector's middle label rank space and lets the layout plan a label point on the intervening route. The edge still draws two short stubs and the label is stationed on the first one, leaving the rank space empty. The data build has the same issue because it requests label room before it determines page splits.
- evidence: read
- severity: medium
- fix: packages/diagram/src/fromData.ts, packages/diagram/src/dataEdges.ts, packages/diagram/src/routeWrites.ts
- size: design
- cause: label room eligibility assumes the layout route will be drawn
- confidence: sure

## A data rebuild drops the route that live layout uses to seed edge order
- where: packages/diagram/src/fromData.ts:76 (graphEdgeOf)
- scenario: Save an edge's layout-authored bends as routed using applyDiagramEdit, as the README shows. Lay out a graph with long edges that run through an intervening rank again. The scene's buildGraph passes the current bends to the layout to seed each edge's in-rank position, while diagramScene constructs its graph without waypoints and layouts seed from the endpoints instead. Saved diagrams can reshuffle long edges on rebuild even though the equivalent live graph supplies the prior ordering.
- evidence: read
- severity: medium
- size: function
- cause: saved routed bends are only read at spec construction, after graph layout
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
<!-- done: 12 findings, files read: 17 -->
