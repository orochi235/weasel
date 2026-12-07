## Angle and spacing handles jump when grabbed off-center
- where: packages/symmetry/src/handleDrag.ts:31 (symmetryHandleChange)
- scenario: At 1× zoom, press a horizontal repeat's step handle at (120, 8) within its 9 px hit circle, then drag to (126, 8). The repeat tilts and its spacing becomes sqrt(126² + 8²), although the drag was entirely horizontal and should extend the step to 126 at the original angle. Returning exactly to the press point jumps back to the original values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absolute pointer position used for a grab with an offset
- confidence: sure

## Angle knob can cover a shape under nonuniform zoom
- where: packages/symmetry/src/guide.ts:70 (guideHandles)
- scenario: With scale (1, 0.01), center (0, 0), axis angle acos(0.1), and a small shape near world (118, 993) at reach about 1000, the knob lands around screen (118, 12). The shape draws around (118, 10), inside the 9 px handle hit circle. The promised clearance should keep the shape available there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: directional scale underestimates the clearance needed around a projected ellipse
- confidence: sure

## Baking a Boolean shape drops its generated path
- where: packages/symmetry/src/bake.ts:137 (copySubtree)
- scenario: Put a Boolean union of two overlapping shapes in a mirror group and bake it. The mirrored Boolean node keeps consumesChildren through statedFields, but loses derivePath, so the operands are still suppressed and the copy no longer draws their union.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subtree cloning omits the path derivation
- confidence: sure

## Baking a symmetry group under a singular ancestor can move its originals
- where: packages/symmetry/src/frames.ts:29 (keepContentsPut)
- scenario: Under an ancestor with transform [0, 0, 0, 1], put a symmetry group with local y = 100 and a mark with local y = 20. Baking swaps the group for a derived envelope, which no longer supplies a frame. Rebasing the mark through the singular ancestor fails, leaving y = 20 in place of y = 120 even along the surviving axis.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/bake.ts
- size: design
- cause: failed rebase ignored after reparenting
- confidence: sure

## Baking loses a clip factory on the symmetry group itself
- where: packages/symmetry/src/bake.ts:87 (bakeInBatch)
- scenario: Add a symmetry group with a custom clipFromPose that clips half of a child rectangle. Live copies carry that clip. After baking, the original and its mirror both show the whole rectangle because the replacement group omits the clip factory. A clip around the replacement as a whole would also fail to reproduce the individual transformed clips.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replacement group discards the clip and flattens copy boundaries
- confidence: sure

## Wallpaper search can discard the nearest cells before sorting
- where: packages/symmetry/src/wallpaper.ts:64 (latticePoints)
- scenario: For an orthogonal lattice with spacing 1, rowSpacing 0.001, and extent {x:-600,y:-1,width:1200,height:2}, the search trims both index ranges to 1025. It drops the point (0, 0.513) before sorting and keeps points with |x| = 1 even though the dropped point is closer to the center. The copy cap should keep the nearest cells.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independently truncating the lattice indices before ranking by world distance
- confidence: sure

## Cancelling a handle drag can erase an unrelated scene edit
- where: packages/symmetry/src/frames.ts:40 (restorer)
- scenario: While dragging the center, change the group's symmetry kind through a controller update, then cancel the drag. The restore writes the entire data object saved on press, silently undoing the kind change while leaving its undo entry in history. The center drag only owns the pose changes it previewed.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/handleDrag.ts
- size: design
- cause: teardown restores a whole pre-drag snapshot without tracking preview ownership
- confidence: sure

## A hidden descendant can push the angle knob off the canvas
- where: packages/symmetry/src/frames.ts:68 (reachUnder)
- scenario: Hide a mark 2,000 world units from the active group's center while keeping a small visible mark near the center. At 1× zoom the hidden mark still extends reach by about 2,000 px, placing the angle knob off a typical canvas even though no visible mark requires that clearance.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reach measures hidden subtrees
- confidence: sure

## The guide still claims handle drags on a locked symmetry group
- where: packages/symmetry/src/controller.ts:154 (createSymmetry)
- scenario: Activate a symmetry group and lock its layer. The guide still offers exclusive drag handles. Dragging the angle invokes preview, whose scene.update throws under the lock guard. The locked group should offer no actionable handle.
- evidence: read
- severity: medium
- fix: packages/symmetry/src/handleDrag.ts
- size: function
- cause: guide and gesture start omit scene lock eligibility
- confidence: sure

## Coincident step and row handles make the row impossible to grab
- where: packages/symmetry/src/guide.ts:197 (createSymmetryGuideLayer)
- scenario: Drag the wallpaper row exactly onto the step handle, for example with an axis snapped to 0 and both spacings at 120. The lattice collapses and the two handles share a point. Every press in reach ties and always selects the step. There is no press that can grab the row to reopen the lattice while keeping the step fixed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed tie priority for coincident handles
- confidence: sure

## A parsed spec can mutate the default extent for future groups
- where: packages/symmetry/src/group.ts:49 (symmetrySpecOf)
- scenario: Parse a missing spec with symmetrySpecOf(undefined), then assign the returned extent.width while preparing a new wallpaper. A later symmetryGroupSpec call with no extent uses that edited width instead of 720. Both calls reach the same mutable default extent object.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shallow default copy exposes shared mutable extent
- confidence: sure

## The property-test affine lookup misses matches admitted by its tolerance
- where: packages/symmetry/src/pbt.fixture.ts:78 (lookup)
- scenario: Index [1,0,0,1,1000000000,0] with cellSize 10, then query [1,0,0,1,1000000050,0] with default tolerance. near returns true because the translation tolerance is about 100, but lookup checks only adjacent buckets and returns false because the translations are five buckets apart.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed bucket search radius ignores relative tolerance
- confidence: sure

## Baking changes the order of transforms for a nested custom copy group
- where: packages/symmetry/src/bake.ts:146 (copySubtree)
- scenario: Inside a vertical mirror centered at x = 0, put a plain group with a copiesFromPose callback that translates by +100 on x, and a mark centered at x = 20. The live mirror of the nested copy is at x = -120. After baking, the mirrored mark is at -20 and its copied parent still translates it by +100, placing the image at x = 80.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: world-space copy callback reused after applying the outer transform to the subtree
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

<!-- done: 13 findings, files read: 11 -->
