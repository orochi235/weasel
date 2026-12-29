## The huge stroke bounds benchmark command points to a nonexistent file
- where: packages/svg/src/stroke/hugeStrokeBounds.bench.ts:6 (file header)
- scenario: Run the header's command from the repository root → tsx looks for packages/svg/src/hugeStrokeBounds.bench.ts and fails before measuring anything. The benchmark is under packages/svg/src/stroke/.
- evidence: read
- severity: low
- size: line
- cause: stale benchmark path
- confidence: sure

## A screen-width aligned stroke treats unfilled open contours as filled
- where: packages/svg/src/stroke/alignedPathStroke.ts:34 (alignedPathCopyXml)
- scenario: Export an open triangle with `openFill: 'none'` and a solid inner stroke of width `{ px: 4 }` → the clip implicitly closes the triangle and shows an inner ribbon. The kit clips against the path's filled region, which is empty. An outer stroke on the same path also loses the part inside that triangle.
- evidence: read
- severity: medium
- size: function
- cause: clip and mask ignore the path's open-fill rule
- confidence: sure

## Zooming out crops a non-scaling outer stroke at its mask boundary
- where: packages/svg/src/stroke/alignedPathStroke.ts:44 (alignedPathCopyXml)
- scenario: Export a 10 × 10 rectangle with a 4px outer stroke under a group scaled to 0.1 → the mask's 28 local units of padding reach only 2.8 screen pixels beyond the path at a 1:1 root viewport. The outer 1.2 pixels of the stroke disappear at the mask edge.
- evidence: read
- severity: medium
- size: design
- cause: finite local-space mask padding for a screen-space stroke
- confidence: sure

## Trimmed rounded corners can acquire two mid markers
- where: packages/svg/src/stroke/trimmedStroke.ts:49 (withTrimDrawn)
- scenario: Export an open polyline with one rounded interior corner, an opaque mid marker and a trim that cuts the first straight segment but includes the whole corner → the cut path has a vertex at each end of the rounding and no corner metadata. The SVG writes a mid marker at both vertices, while the renderer draws one at the midpoint of the rounded corner.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/midMarks.ts, packages/svg/src/write/pathForm.ts
- size: design
- cause: geometric trim discards authored anchor provenance
- confidence: sure

## Trim-split copies lose the source ID used for decoration
- where: packages/svg/src/stroke/openSubpathFill.ts:126 (drawsAsGroup)
- scenario: Export a copied path carrying `id` and `copyOf`, with visible fill and a partially trimmed stroke, and a serializer decoration keyed by the source ID → trim creates a group before serialization and transfers only the copy's ID. The decoration lookup falls through without the source ID, so the copy misses the source's decoration.
- evidence: read
- severity: medium
- size: line
- cause: generated group drops copyOf
- confidence: sure

## A seated arrow cuts the wrong length from a non-scaling shaft
- where: packages/svg/src/stroke/seatCut.ts:28 (seatCutOf)
- scenario: Export an open line with width `{ px: 2 }` and the built-in unsized arrow at its end inside a group scaled 2× → the shaft loses six local units, or 12 screen pixels, while the kit places the arrow's back six screen pixels from the authored end. The cut already disagrees at the document's nominal viewport size.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/pathForm.ts, packages/svg/src/write/serialize.ts
- size: design
- cause: screen-width inset applied to local path geometry
- confidence: sure

## A cut shaft can inherit the unseated marker definition
- where: packages/svg/src/stroke/seatedHeads.ts:47 (withSeatedHeads)
- scenario: Parse a group that supplies a solid stroke and the built-in arrow as its end marker, with an open unfilled child line inheriting that stroke, then export it → seating shortens the line but leaves `inherits.stroke` set when the paint is solid. The writer removes the child's seated marker reference and the group supplies the tip-anchored definition, placing the arrow's tip at the cut instead of putting its back there.
- evidence: read
- severity: medium
- size: line
- cause: changed marker placement keeps stroke inheritance
- confidence: sure

## Inside-aligned dashed rectangles measure dashes on a different perimeter
- where: packages/svg/src/stroke/alignedPathStroke.ts:34 (alignedPathCopyXml)
- scenario: Export a 40 × 30 rectangle with a 6px inner stroke, miter joins, and dash pattern `[5, 5]`, at a 1:1 viewport → SVG follows the 40 × 30 perimeter and clips the ribbon. The renderer dashes a 34 × 24 centerline inset by 3px, so both the dash endpoints and the phase on successive sides differ.
- evidence: read
- severity: medium
- size: design
- cause: aligned copy only implements the clipping algorithm
- confidence: sure

## Moving mid markers to a carrier reverses their paint order with the end marker
- where: packages/svg/src/stroke/seatedHeads.ts:43 (withSeatedHeads)
- scenario: Put a red mid marker on the final bend of an open shaft and a blue seated end marker close enough to overlap it → the kit paints the blue end marker on top. SVG paints the end marker with the cut shaft, then paints the red marker over it on the following carrier.
- evidence: read
- severity: medium
- fix: packages/svg/src/write/serialize.ts
- size: function
- cause: mid carrier always follows the shaft and its end marker
- confidence: sure

## Dash normalization measures a multi-subpath stroke before its heads shorten it
- where: packages/svg/src/stroke/resolvedDashes.ts:37 (pathDashes)
- scenario: Export a compound path of 1,010 open strokes of length 100 with width 2, an end arrow, and dash pattern `[1, 1]` → the export sees length 101,000 and normalizes the dash to solid because seatCutOf declines a compound path. The renderer shortens each by the arrow's six-unit inset, leaving total length 94,940, so its dash budget keeps the pattern.
- evidence: read
- severity: low
- size: function
- cause: single-subpath seat calculation reused for whole-path dash budgeting
- confidence: sure

## A removed mid-marker registration can make a rounded path fully opaque
- where: packages/svg/src/stroke/midMarks.ts:19 (midsNeedOwnPath)
- scenario: Export a rounded elbow with node opacity 0.4 after its custom mid marker has been deregistered → the presence of the marker key selects a separate carrier and defers opacity to a wrapper. Marker placement skips the unknown key, so no carrier or wrapper is written and the elbow draws at full opacity. Only the missing marker should disappear.
- evidence: read
- severity: low
- fix: packages/svg/src/write/serialize.ts
- size: function
- cause: opacity placement depends on a carrier that may be empty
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

<!-- done: 11 findings, files read: 11 -->
