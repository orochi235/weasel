## The stroke bounds benchmark's run command points to a missing file
- where: packages/svg/src/stroke/hugeStrokeBounds.bench.ts:6 (module usage)
- scenario: Running the documented command from the repository root points tsx at packages/svg/src/hugeStrokeBounds.bench.ts. The benchmark lives under packages/svg/src/stroke/ and the documented command should launch it there.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/hugeStrokeBounds.bench.ts
- size: line
- cause: stale benchmark path
- confidence: sure

## Screen-width alignment uses open contours that the renderer excludes
- where: packages/svg/src/stroke/alignedPathStroke.ts:34 (alignedPathCopyXml)
- scenario: Export an open triangular contour with openFill set to 'skip', no fill paint, and an inner 4px stroke. The kit clips against an empty fill region and draws no stroke. The SVG clip uses the original path data, so SVG closes the triangle implicitly and draws an inner stroke along its sides. An outer stroke likewise loses the portion on the implicitly filled side.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/alignedPathStroke.ts
- size: function
- cause: clip and mask use the full shaft path as the fill region
- confidence: sure

## The outer screen-width mask clips the stroke as the path scales down
- where: packages/svg/src/stroke/alignedPathStroke.ts:44 (alignedPathCopyXml)
- scenario: Export a 10-by-10 square under a group scaled by 0.05 with an outer 4px stroke. The mask extends 28 local units beyond the square, only 1.4 screen pixels after the group transform. The outer stroke should extend 4 screen pixels and instead gets cut off by the mask.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/alignedPathStroke.ts
- size: design
- cause: finite local mask padding for a non-scaling stroke
- confidence: sure

## A dashed aligned rectangle uses the wrong dash track
- where: packages/svg/src/stroke/alignedPathStroke.ts:35 (alignedPathCopyXml)
- scenario: Export a 100-by-100 RectPath with an outer 10px miter stroke and dash [12, 8] at 1:1 scale. The kit's aligned rectangle fast path dashes the expanded rectangle, whose sides are 110 units long. The SVG copy dashes the original 100-unit sides and masks a double-width stroke, so dash boundaries around the corners and on the later edges differ.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/alignedPathStroke.ts
- size: design
- cause: clipped copy ignores the shifted rectangle dash geometry
- confidence: sure

## A seated shaft can inherit the unseated marker reference
- where: packages/svg/src/stroke/seatedHeads.ts:47 (withSeatedHeads)
- scenario: Give a group a solid stroke with an arrow marker and its unfilled open child the same effective stroke with inherits.stroke set. The child shaft is shortened but withSeatedHeads keeps the stroke object and its inheritance flag. fitLeafXml drops the child's seated marker reference and the group supplies its tip reference, putting the arrow tip on the shortened endpoint.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/seatedHeads.ts
- size: line
- cause: seating changes the stroke attributes without clearing inheritance
- confidence: sure

## Grouping a trimmed copy loses its source decoration
- where: packages/svg/src/stroke/openSubpathFill.ts:126 (drawsAsGroup)
- scenario: Serialize a visible copy with its own id, copyOf pointing to its source, a fill and a partial stroke trim. Supply decorate.attrsOf for the source id only. The trim pass replaces the copy with a group and drops copyOf before nodeXml checks it, so the copy loses the source decoration.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/openSubpathFill.ts
- size: line
- cause: generated group drops copyOf
- confidence: sure

## A trimmed rounded corner can acquire two mid markers
- where: packages/svg/src/stroke/trimmedStroke.ts:49 (withTrimDrawn)
- scenario: Trim the start of a line with an interior rounded corner and a dot mid marker, leaving the entire corner visible. trimmedPath emits the resolved corner curve and discards the authored corner mapping. The serializer sees an ordinary curve with a vertex at each end and places two SVG mid markers where the kit places one halfway along the original corner cut.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/midMarks.ts, packages/svg/src/write/pathForm.ts
- size: design
- cause: trim lowers corner geometry before marker sites are selected
- confidence: sure

## A corner marker request can drop the whole node's opacity
- where: packages/svg/src/stroke/midMarks.ts:19 (midsNeedOwnPath)
- scenario: Export an opaque fill with node opacity 0.4 and a centered stroke on a closed polygon with rounded corners and an unregistered markerMid key. The carrier is requested, then markerPlacements returns no sites. pathXml suppresses the authored path's opacity in anticipation of a wrapper and returns the bare path when the carrier is empty. The fill and stroke should retain opacity 0.4.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: function
- cause: carrier eligibility can be true when no carrier is written
- confidence: sure

## Off-path mid markers paint over the end marker
- where: packages/svg/src/stroke/seatedHeads.ts:41 (withSeatedHeads)
- scenario: Export a bent line with a large solid red mid marker and an overlapping blue seated end marker. The kit draws the end marker over the mid marker. With seating, SVG draws the end marker with the shaft and then the separate mid-marker path paints red over it.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: design
- cause: marker carrier is always appended after the shaft and its end marker
- confidence: sure

## Dash fallback reads the full length of an outlined seated shaft
- where: packages/svg/src/stroke/resolvedDashes.ts:37 (pathDashes)
- scenario: Apply vertex widths and a seated arrow to a 100-unit open line. Choose a dash just fine enough to cross MAX_DASH_RUNS on the original line, but coarse enough to fall below it after the arrow inset. seatCutOf refuses outlined strokes, so pathDashes strips the dash before the outline is built, even though the kit's dash decision reads the inset-shortened length.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/seatCut.ts
- size: function
- cause: dash measurement uses a helper gated on native SVG drawing
- confidence: sure

## Rounded mid-marker carriers discard the path's precision origin
- where: packages/svg/src/stroke/midMarks.ts:36 (midSitesPath)
- scenario: Use the documented rebased PathBuilder workflow to author a short rounded connector near (100000000, 100000000), with a mid marker. The shaft exports its precise offsets. The marker carrier adds the origin back and explicitly disables rebasing before storing Float32 coordinates, rounding the marker position by several units and potentially collapsing its one-unit tangent segments.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/midMarks.ts
- size: line
- cause: carrier forces absolute Float32 coordinates
- confidence: sure

## A screen-sized head cuts the shaft in local units
- where: packages/svg/src/stroke/seatCut.ts:26 (seatCutOf)
- scenario: Export a long open line in a group scaled by 2 with a 4px stroke and a normal sized-by-stroke seated arrow. The exporter converts the 4px width to the number 4 and subtracts that many local units per unit of marker inset. After scaling, the gap is 8 screen pixels per unit of inset, double the gap the renderer uses.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/pathForm.ts, packages/svg/src/write/serialize.ts
- size: design
- cause: seating has no transform or screen metric
- confidence: sure

## A translucent trim with no markers can unnecessarily bake a screen width
- where: packages/svg/src/stroke/outlinedStroke.ts:20 (strokeRunsOf)
- scenario: Trim a compound path starting at its first closed subpath and ending midway through its following open subpath. Use a translucent 4px stroke with neither dashes nor markers. Both runs can share one native non-scaling stroke, but byClosed forces a split on their source closure alone. writesOutlineOn then bakes the width into an outline, which scales with the SVG.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/outlinedStroke.ts
- size: line
- cause: run splitting checks source closure without checking for end markers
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
