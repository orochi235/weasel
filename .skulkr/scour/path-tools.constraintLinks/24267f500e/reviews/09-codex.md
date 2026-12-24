## A second mark on a short segment lands beyond the shape
- where: packages/path-tools/src/constraints/constraintMarkLayout.ts:73 (frameOf)
- scenario: Put horizontal and length constraints on a 30-screen-pixel top edge of a rectangle. The second mark's center is 15 + 20 pixels along the edge, already 5 pixels past the corner. Both candidate normal offsets retain that out-of-bounds coordinate. The dimension bar can sit outside the shape and miss the shape-based click route. The mark should remain reachable when the shape is zoomed to this size.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unbounded per-segment slot offset
- confidence: sure

## Fill correction can place two marks in the same anchor slot
- where: packages/path-tools/src/constraints/constraintMarkLayout.ts:178 (markStrokes)
- scenario: At the corner of a large square, order three marks with the first and third both onPath constraints for that anchor. The first direction follows the inward diagonal and the third is its reverse. The fill check flips the third back onto the first, producing identical strokes. Clicking their shared glyph cannot select both constraints individually.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: independently reflecting angular slots
- confidence: sure

## Adding a horizontal constraint can report a conflict on a solvable linked path
- where: packages/path-tools/src/constraints/constraintsExtension.ts:54 (finishedList)
- scenario: One end of a sloped segment is linked coincident to an anchor on a locked path. Add a horizontal constraint to the segment. The initial local solve moves both ends toward their mean height. The joint edit classifies the new horizontal constraint as already broken in the committed path and skips it. Restoring the linked end to the locked anchor then breaks horizontality, so the postcheck stores the new constraint with the original sloped geometry. The free end could move to the locked end's height and satisfy both constraints.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts, packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: new constraints classified as pre-existing failures
- confidence: sure

## Editing anchor topology can silently retarget a locked link
- where: packages/path-tools/src/constraints/constraintLinks.ts:189 (finishLinkedEdit)
- scenario: Link the last anchor of an editable path to another path and lock the annotation layer that holds the link. Insert an anchor earlier in the editable path. The solve shifts the recorded indices, including the base index for the second path, but skips writing the locked link and commits the insertion. The link now reads the old indices as different anchors. The edit should preserve the linked endpoints or refuse the topology change if it cannot update the link.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: discarding link remaps after accepting the path edit
- confidence: sure

## Link targets accept an anchor tuple incompatible with their kind
- where: packages/path-tools/src/constraints/linkAnchor.ts:67 (LinkTarget)
- scenario: A caller building a segment target for linkConstraint can supply kind onPath and anchors [2], which typechecks. The generated onPath constraint has NaN for its second segment index and cannot hold. The target type should require two indices for a segment and one for coincidence.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: independent kind and tuple unions
- confidence: sure

## Open filled polygons skip the fill test for mark placement
- where: packages/path-tools/src/constraints/constraintsExtension.ts:107 (screenFillOf)
- scenario: Import a filled concave SVG polygon path specified with M and L commands and no Z. Fill hit testing implicitly closes the subpath. On a concave edge where the anchor centroid is on the exterior side, the extension places the mark outside the rendered fill because it sees no Z and disables its fill test. The same outline written with Z picks the interior side.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: explicit close required for implicitly closed fill
- confidence: sure

## Files read

packages/path-tools/src/constraints/constraintLinks.ts
packages/path-tools/src/constraints/constraintMarkLayout.ts
packages/path-tools/src/constraints/constraintsExtension.ts
packages/path-tools/src/constraints/linkAnchor.ts
packages/path-tools/src/constraints/pathConstraints.ts
packages/path-tools/src/drape/drape.ts
packages/path-tools/src/extremes/addExtremes.ts

<!-- done: 6 findings, files read: 7 -->
