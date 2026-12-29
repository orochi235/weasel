## The huge-stroke benchmark's invocation points to a missing file
- where: packages/svg/src/stroke/hugeStrokeBounds.bench.ts:6 (module invocation)
- scenario: Run the command in the header from the repository root → tsx cannot find the entry point because the command omits the stroke directory.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: stale benchmark entry-point path
- confidence: sure

## Screen-width aligned strokes clip against open contours that the renderer leaves empty
- where: packages/svg/src/stroke/alignedPathStroke.ts:34 (alignedPathCopyXml)
- scenario: Export an open triangular contour with `openFill: 'none'` and a 4 px inner stroke → the SVG clip implicitly closes the triangle and shows the stroke along its inner edge. The renderer has no filled region to intersect. With outer alignment the same implicit fill instead erases the inside half of a ribbon that should remain whole.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: the stroke cut reuses shaft geometry as fill geometry
- confidence: sure

## The outer-stroke mask crops a non-scaling stroke under a scaled-down group
- where: packages/svg/src/stroke/alignedPathStroke.ts:44 (alignedPathCopyXml)
- scenario: Export a 20 by 20 square with a 6 px outer stroke in a 0.05-scale group and view it at root scale 1 → the mask extends only 2.6 root units past the square while the non-scaling stroke extends 6. The exported outer stroke is clipped to the smaller reach.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: design
- cause: mask padding uses local units for a screen-space width
- confidence: sure

## A native trim puts two mid markers on a single rounded corner
- where: packages/svg/src/stroke/trimmedStroke.ts:49 (withTrimDrawn)
- scenario: Give the middle vertex of `M0 0L100 0L100 100` a 20-unit round corner and a mid dot, then trim the last 10 units of the vertical leg → the trimmed geometry has a separate command boundary at each end of the corner, and both get native mid markers. The renderer keeps one marker for the authored vertex, halfway along its cut.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/outlinedStroke.ts, packages/svg/src/stroke/midMarks.ts
- size: design
- cause: baking the window discards authored corner provenance before marker placement
- confidence: sure

## Moving a rounded path far from the origin can shift its exported mid markers by several units
- where: packages/svg/src/stroke/midMarks.ts:36 (midSitesPath)
- scenario: Place a right-angle corner at x = 100000000 with radius 20 using a path origin near the corner, then export a mid marker on it → the shaft retains sub-unit offsets but the marker carrier packs absolute coordinates into Float32, rounding its site by up to 4 units and potentially collapsing its one-unit tangent segments.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: marker carrier disables origin-relative coordinates
- confidence: sure

## Seating a head can discard the seated marker on an inherited stroke
- where: packages/svg/src/stroke/seatedHeads.ts:47 (withSeatedHeads)
- scenario: Parse an SVG group that supplies a black stroke and `marker-end` referring to a seating arrow, with an unfilled line inheriting the stroke, then serialize it → the line is cut and gets a seated marker reference, but the stroke object is unchanged for a solid color. The inheritance pass drops the line's marker reference, leaving the group's unseated marker with its tip at the cut end.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: function
- cause: a seated shaft keeps stroke inheritance when its paint is unchanged
- confidence: sure

## A separate rounded-corner marker carrier leaves inherited mid markers on the shaft
- where: packages/svg/src/stroke/midMarks.ts:20 (midsNeedOwnPath)
- scenario: Serialize a rounded elbow that inherits its stroke and mid dot from a group → the supplemental path draws one dot halfway along the corner, but the shaft still inherits the group's native marker-mid and draws additional dots at the two corner-curve boundaries.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: line
- cause: private mid-marker substitution does not disable stroke inheritance
- confidence: sure

## A cut shaft paints its mids over its end head
- where: packages/svg/src/stroke/seatedHeads.ts:43 (withSeatedHeads)
- scenario: Export `M0 0L90 0L90 10` with a large red mid dot on the elbow and a blue seating arrow at the end, sized to overlap the dot → the marker carrier is emitted after the shaft and paints the dot over the arrow. The renderer paints the mid before the end head, putting blue over red where they meet.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts, packages/svg/src/stroke/outlinedStroke.ts
- size: design
- cause: the carrier moves mids after the element that paints the end head
- confidence: sure

## Dash resolution counts shaft segments removed by seated heads on compound paths
- where: packages/svg/src/stroke/resolvedDashes.ts:37 (pathDashes)
- scenario: Export two 50,000-unit open subpaths with dash `[1, 0.99]` and a width-100 seating arrow at each end → the 100,000-unit authored total exceeds the 100,000-run ceiling and the writer drops the dash. The renderer cuts 300 units off each subpath first, leaving 99,400 units and about 99,899 runs, so the pattern should stay dashed.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/seatCut.ts
- size: function
- cause: the dash prepass uses a cut helper restricted to single-subpath emission
- confidence: sure

## Splitting a trimmed path loses its source-id decoration
- where: packages/svg/src/stroke/openSubpathFill.ts:138 (drawsAsGroup)
- scenario: Export a copy with its own id and `copyOf` set by the kit exporter, then decorate only its source id. A partial trim on a filled copy makes a group before decorations run → the group keeps the copy's id but loses the source reference, so the source decoration no longer reaches the copy.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: group construction leaves out copyOf
- confidence: sure

## A seating cut scales with its group even when the stroke is measured in pixels
- where: packages/svg/src/stroke/seatCut.ts:27 (seatCutOf)
- scenario: Export a 100-unit horizontal line with a 4 px stroke and a default-sized end arrow inside a group scaled by two. At root scale 1 the 3-width inset should cut back 12 root units. The writer cuts 12 local units before emitting the transform, leaving the shaft 24 root units short.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/seatedHeads.ts, packages/svg/src/write/pathForm.ts, packages/svg/src/write/serialize.ts
- size: design
- cause: seating measures a screen-space inset along untransformed geometry
- confidence: sure

## A normalized solid dash loses the offset an animation can use
- where: packages/svg/src/stroke/resolvedDashes.ts:30 (resolvedDash)
- scenario: Serialize a stroke with `dash: []` and `dashOffset: 3` and decorate its id with an animation of `stroke-dasharray` → the animated pattern starts at offset 0. The equivalent solid stroke declared without `dash` retains offset 3, which the writer explicitly supports for dash animations.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: solid normalization removes the independent phase
- confidence: sure

## Mid markers on an auxiliary path lose the line's stroke opacity
- where: packages/svg/src/stroke/strokeOutlineSvg.ts:268 (strokeMarksXml)
- scenario: Export a rounded elbow with black stroke paint, `stroke.opacity: 0.5`, and a default line-painted mid dot → the shaft is translucent, but the dot's marker definition paints with `context-stroke`, which resolves the black paint without the referencing element's separate stroke-opacity. The dot is opaque where the renderer uses the translucent line paint.
- evidence: read
- severity: medium
- fix: packages/svg/src/references/markerDefs.ts, packages/svg/src/write/serialize.ts
- size: design
- cause: the marker carrier has no separate channel for line-paint opacity
- confidence: sure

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

<!-- done: 13 findings, files read: 11 -->
