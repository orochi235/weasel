## Baking a clipped symmetry group applies one clip to all copies
- where: packages/symmetry/src/bake.ts:87 (bakeInBatch)
- scenario: Add a box clip to a mirror group whose original is on one side of the axis. Live rendering wraps each copy in its own transformed clip. Baking puts the originals and reflected nodes under one derived group with the original clip declaration, so the original clip box is recomputed from all children and can expose previously clipped paint. A custom clipFromPose callback disappears entirely.
- evidence: read
- severity: medium
- size: design
- cause: one replacement container represents all clip instances
- confidence: sure

## Baking a nested copying container recomputes the wrong copy transforms
- where: packages/symmetry/src/bake.ts:147 (copySubtree)
- scenario: Put a custom group that makes a fixed +20 x translation inside a mirror group whose axis is vertical. The live outer reflection puts that translated instance 20 units to the left of the reflected original. The baked reflected group retains the same +20 x callback and puts the instance to the right.
- evidence: read
- severity: medium
- size: function
- cause: copied transform callback is reused without conjugation
- confidence: sure

## Baking uses the symmetry group's plane for leaves drawn in other planes
- where: packages/symmetry/src/bake.ts:102 (bakeInBatch)
- scenario: Put a foreground-layer mark inside a symmetry group on a parallax layer. The live renderer converts the group copy transform into the mark's layer before painting, so a mirror axis offset between the two planes is reflected in the result. Baking applies the raw group transform to the foreground mark and leaves it at a different position.
- evidence: read
- severity: low
- size: design
- cause: copy transforms assume all descendants share the group plane
- confidence: sure

## The angle knob can move off canvas because of a hidden descendant
- where: packages/symmetry/src/frames.ts:68 (reachUnder)
- scenario: Hide a distant child of a mirror group. The renderer stops painting that subtree, but reachUnder still measures it and moves the angle knob beyond it, potentially off the canvas even when all painted children are close to the center.
- evidence: read
- severity: medium
- size: function
- cause: guide reach ignores subtree visibility
- confidence: sure

## Baking a symmetry group can delete nodes outside it
- where: packages/symmetry/src/bake.ts:105 (bakeInBatch)
- scenario: A sibling annotation derives its pose from the symmetry group's ID using dependsOn. Baking moves the children to a fresh group and removes the old ID. Scene removal cascades to the annotation and its subtree, so the annotation disappears even though the bake replaced its dependency.
- evidence: read
- severity: medium
- size: design
- cause: replacement does not retarget scene dependencies before removal
- confidence: sure

## Baked copies lose derived paths
- where: packages/symmetry/src/bake.ts:137 (copySubtree)
- scenario: Put a filled boolean result that computes its path from operands inside a mirror group. The live reflection paints the derived outline. The baked node copies data and a box pose but drops derivePath and its dependencies, so it cannot draw the reflected boolean result.
- evidence: read
- severity: medium
- size: design
- cause: copied node omits derived geometry
- confidence: sure

## Baking under a singular ancestor displaces originals along the surviving axis
- where: packages/symmetry/src/frames.ts:28 (keepContentsPut)
- scenario: A parent flattens x with transform [0, 0, 0, 1]. In its symmetry group at local y=100, a child at local y=20 draws at y=120. Baking moves the child into a derived envelope that no longer contributes the 100 offset. Rebasing returns null under the singular ancestor, so the original draws at y=20.
- evidence: read
- severity: low
- fix: packages/symmetry/src/bake.ts
- size: function
- cause: failed rebase still commits a change of parent frame
- confidence: sure

## Locking a child makes the active center handle fail on drag
- where: packages/symmetry/src/controller.ts:118 (createSymmetry)
- scenario: Lock a mark inside an active mirror group in the default frame-composing scene. The center handle still claims and starts a drag. Moving it calls setPose on the locked mark to compensate for the moved parent, and the scene throws. The group can instead decline the drag or support a compensating rebase that preserves the locked mark's position.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/frames.ts, packages/symmetry/src/handleDrag.ts, packages/symmetry/src/guide.ts
- size: function
- cause: draggable center ignores locks on nodes that must be rebased
- confidence: sure

## The angle knob can cover content in a stretched view
- where: packages/symmetry/src/guide.ts:70 (guideHandles)
- scenario: With view scale (10, 1), a 45° axis, world reach about 100 and a 9px hit radius, the angle knob lands near screen (725, 72.5) relative to center. A small mark near world (72.5, 68) is within that reach and draws less than 5px from the knob, so pressing the mark takes the angle handle.
- evidence: read
- severity: medium
- size: function
- cause: clearance is added along a scaled ray instead of measured against the projected reach ellipse
- confidence: sure

## A coincident repeat step makes the center handle unreachable
- where: packages/symmetry/src/guide.ts:65 (guideHandles)
- scenario: Set repeat spacing to zero or zoom a short step until it rounds to the center's screen coordinate. Step and center have the same hit circle. The step wins every tie, so there is nowhere to press to move the center.
- evidence: read
- severity: low
- size: function
- cause: coincident handles share their hit region with fixed precedence
- confidence: sure

## Pressing off-center makes a step or angle handle jump on first movement
- where: packages/symmetry/src/handleDrag.ts:31 (symmetryHandleChange)
- scenario: For a horizontal repeat with spacing 100 at unit zoom, press at (100, 8) relative to the group center and drag horizontally to (102, 8) with snapping suspended. The guide accepts the press within its 9px hit radius. The repeat acquires an angle of about 4.5° from the original press offset, although the drag itself was horizontal.
- evidence: read
- severity: medium
- size: function
- cause: non-center handle math substitutes pointer position for handle position
- confidence: sure

## Ending an angle drag can undo an independent edit to a child
- where: packages/symmetry/src/frames.ts:43 (restorer)
- scenario: Start dragging the angle knob, then change a child mark's pose through the scene while the drag is open, for example from an inspector. Angle preview only writes the group's data. Commit or cancel still restores the child's pose from the start of the drag, overwriting the independent edit without recording that overwrite in history.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/handleDrag.ts
- size: function
- cause: rollback restores all captured fields regardless of which ones the preview wrote
- confidence: sure

## Wallpaper search can miss every lattice point in an offset extent
- where: packages/symmetry/src/wallpaper.ts:70 (latticePoints)
- scenario: Use unit spacing, angle π/4, row angle π/2 and extent { x: 10000, y: 0, width: 10000, height: 10000 }. The search budget trims i to roughly 7071 through 8095 and j to -1024 through 0 independently. No tested pair reaches x=10000, even though the extent contains millions of valid lattice points and the cap should retain those nearest the center.
- evidence: read
- severity: medium
- size: function
- cause: search windows are centered on independent indices without intersecting the extent
- confidence: sure

## Wallpaper boundary tolerance can admit points outside a long narrow extent
- where: packages/symmetry/src/wallpaper.ts:75 (latticePoints)
- scenario: Use a unit rectangular lattice and extent { x: 0, y: 0.2, width: 1000000000, height: 0.1 }. No integer row lies in y=0.2 through 0.3. The width sets the tolerance to 1 on both axes and admits the adjacent integer rows into the strip.
- evidence: read
- severity: low
- size: line
- cause: tolerance on each axis is based on the longest extent dimension
- confidence: sure

## Baking discards the original group's layout strategy
- where: packages/symmetry/src/bake.ts:87 (bakeInBatch)
- scenario: Attach a stack layout to a symmetry group. After baking, adding a child to the replacement plain group no longer invokes that stack layout, even though the original children's content was preserved and baking was only asked to materialize the symmetry.
- evidence: read
- severity: low
- size: design
- cause: replacement spec omits the group's layout
- confidence: sure

## Default wallpaper extents are shared between new group specs
- where: packages/symmetry/src/group.ts:100 (symmetryGroupSpec)
- scenario: Build two group specs with default extents. Before adding either to a scene, customize the first by assigning first.data.symmetry.extent.width = 100. The second spec and future default specs also acquire width 100 because each exposes the same mutable default rectangle.
- evidence: read
- severity: low
- size: line
- cause: shallow spread aliases the mutable default extent
- confidence: sure

## Repeat and wallpaper guides emit invalid geometry for nonfinite steps
- where: packages/symmetry/src/guide.ts:66 (guideHandles)
- scenario: Update a repeat's spacing to Infinity, as can happen when a custom number field parses an overflowing exponent. Copy generation drops the nonfinite transforms, but the guide passes infinite or NaN step coordinates into its line and handle paths instead of leaving the invalid step handle out.
- evidence: read
- severity: low
- size: function
- cause: handle geometry bypasses transform finiteness checks
- confidence: sure

## Files read

packages/symmetry/src/bake.ts
packages/symmetry/src/controller.ts
packages/symmetry/src/frames.ts
packages/symmetry/src/group.ts
packages/symmetry/src/guide.ts
packages/symmetry/src/handleDrag.ts
packages/symmetry/src/index.ts
packages/symmetry/src/kinds.ts
packages/symmetry/src/pbt.fixture.ts
packages/symmetry/src/settings.ts
packages/symmetry/src/wallpaper.ts

<!-- done: 17 findings, files read: 11 -->
