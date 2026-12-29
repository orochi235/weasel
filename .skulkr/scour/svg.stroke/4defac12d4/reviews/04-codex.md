## The huge-stroke benchmark's documented command names a missing file
- where: packages/svg/src/stroke/hugeStrokeBounds.bench.ts:6 (module instructions)
- scenario: Run the documented command from the repository root → tsx looks for the script directly under src and cannot start it. The runnable script is under src/stroke.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/hugeStrokeBounds.bench.ts
- size: line
- cause: stale script path
- confidence: sure

## The outer screen-width stroke mask clips the stroke when zoomed out
- where: packages/svg/src/stroke/alignedPathStroke.ts:44 (alignedPathCopyXml)
- scenario: Draw an outer 4 px stroke around a 10×10 rectangle inside a group scaled to 0.1 → the mask extends 28 local units from the rectangle, or 2.8 screen pixels, and clips the outermost 1.2 pixels of the stroke. The entire 4 px should remain visible.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: design
- cause: finite mask padding in local units for a screen-space stroke
- confidence: sure

## Screen-width alignment treats open contours as filled even when open fill is disabled
- where: packages/svg/src/stroke/alignedPathStroke.ts:35 (alignedPathCopyXml)
- scenario: Export an open triangular path with `openFill: 'none'` and an inner `{ px: 4 }` stroke → the clip implicitly closes the triangle and exposes ink inside it. The kit intersects the inner ribbon with the path's filled area, which is empty in this case. The outer mask likewise subtracts the implicitly closed triangle when it should subtract nothing.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/alignedPathStroke.ts
- size: function
- cause: clipping geometry ignores the path's open-fill policy
- confidence: sure

## A seated arrow inherited from a group lands at the shortened endpoint
- where: packages/svg/src/stroke/seatedHeads.ts:47 (withSeatedHeads)
- scenario: Serialize a group with a solid 4-unit stroke and `markerEnd: 'arrow'`, containing an unfilled 100-unit line with the resolved stroke and `inherits.stroke: true` → the shaft ends at 88 and the writer drops its seated marker attribute because the stroke object and inheritance flag are unchanged. The group supplies the unseated definition, so the tip lands at 88 instead of 100.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/seatedHeads.ts
- size: line
- cause: cut shaft still inherits the unseated marker definition
- confidence: sure

## Screen-width arrow insets scale with the path geometry
- where: packages/svg/src/stroke/seatCut.ts:28 (seatCutOf)
- scenario: Export an open line with a 4 px stroke and the built-in end arrow under a group scaled by 2 → the serializer cuts 12 local units and the shaft ends 24 screen pixels before the original endpoint. The kit cuts three screen-width stroke units, or 12 screen pixels, in the drawing space.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/pathForm.ts, packages/svg/src/stroke/seatedHeads.ts
- size: design
- cause: screen-space marker inset baked into local path data
- confidence: sure

## Dashed aligned rectangles use the dash positions of the unshifted rectangle
- where: packages/svg/src/stroke/alignedPathStroke.ts:35 (alignedPathCopyXml)
- scenario: Export a native rectangular Path of 100×100 with a miter-joined inner stroke 4 px wide and dash [10, 10] → the first dash is measured from the original top-left corner. The kit strokes a 96×96 rectangle inset by 2 pixels and starts measuring there, which also changes the accumulated phase on the later sides.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: design
- cause: alignment copy changes width but does not follow the kit's shifted rectangular centerline
- confidence: sure

## Trimmed rounded paths gain mid markers at generated curve joins
- where: packages/svg/src/stroke/trimmedStroke.ts:49 (withTrimDrawn)
- scenario: Give an open right-angle path a rounded corner and a dot mid marker, then trim a small part from the start while retaining the whole corner → the trimmed geometry contains the entry and exit vertices of the rounded curve but has no live corner data. Native SVG puts a dot at each join. The kit keeps one dot halfway along the cut corner because both generated vertices belong to the same authored anchor.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/midMarks.ts, packages/svg/src/write/pathForm.ts
- size: design
- cause: trim geometry loses authored anchor correspondence before marker placement
- confidence: sure

## A trimmed copy loses decorations addressed to its source
- where: packages/svg/src/stroke/openSubpathFill.ts:127 (drawsAsGroup)
- scenario: Serialize a filled path with a partial trim, its own ID, and `copyOf` pointing to its source. Set an opacity decoration on the source through `SerializeOptions.decorate` → the trim produces a group before serialization, and the group keeps the ID but drops `copyOf`. The writer therefore misses the source decoration for the copy.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/openSubpathFill.ts
- size: line
- cause: synthesized group drops the source identity
- confidence: sure

## Dash cutoff uses the full path length for several seated subpaths
- where: packages/svg/src/stroke/resolvedDashes.ts:37 (pathDashes)
- scenario: Give two open 100-unit subpaths a width-2 stroke, end arrows, and dash [0.0019, 0.0019] → the writer tests the full 200-unit length, since `seatCutOf` declines compound paths, and removes the dash. The renderer cuts 6 units from each subpath and tests the remaining 188 units, below the solid fallback threshold of 190.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/seatCut.ts
- size: function
- cause: dash prepass only accounts for single-subpath insets
- confidence: sure

## A seated end marker paints underneath an overlapping mid marker
- where: packages/svg/src/stroke/seatedHeads.ts:42 (withSeatedHeads)
- scenario: Put a red mid dot at an elbow and a blue seated end arrow on the short segment after it, with sizes that make the heads overlap without consuming the whole shaft → the end arrow paints on the shaft element and the red dot paints on the following carrier. The kit draws the mid marker before the end arrow, so the overlap should show blue.
- evidence: read
- severity: low
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/stroke/strokeOutlineSvg.ts
- size: design
- cause: separate mid-marker carrier is always emitted after the end marker
- confidence: sure

## Mid-marker carriers change the coordinate frame of box-relative stroke paint
- where: packages/svg/src/stroke/strokeOutlineSvg.ts:267 (strokeMarksXml)
- scenario: Put a line-painted mid marker on the rounded elbow of a long path with a box-relative horizontal gradient. The writer supplies the same gradient reference to a short synthetic path around the elbow, so SVG's context-stroke samples the gradient in that carrier's bounds. The kit samples it in the original path's frame.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: function
- cause: box-relative paint copied onto geometry with different bounds
- confidence: likely

## Files read

packages/svg/src/stroke/alignedPathStroke.ts
packages/svg/src/stroke/cutStamp.ts
packages/svg/src/stroke/hugeStrokeBounds.bench.ts
packages/svg/src/stroke/midMarks.ts
packages/svg/src/stroke/openSubpathFill.ts
packages/svg/src/stroke/outlinedStroke.ts
packages/svg/src/stroke/resolvedDashes.ts
packages/svg/src/stroke/seatCut.ts
packages/svg/src/stroke/seatedHeads.ts
packages/svg/src/stroke/strokeOutlineSvg.ts
packages/svg/src/stroke/trimmedStroke.ts
<!-- done: 11 findings, files read: 11 -->
