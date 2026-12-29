## The documented stroke bounds benchmark command points at a missing file
- where: packages/svg/src/stroke/hugeStrokeBounds.bench.ts:6 (run instructions)
- scenario: Run the documented command from the repository root → tsx is given packages/svg/src/hugeStrokeBounds.bench.ts, but the entry point is under src/stroke/.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/hugeStrokeBounds.bench.ts
- size: line
- cause: stale entry point path
- confidence: sure

## Pixel-aligned strokes clip against open subpaths that the renderer leaves unfilled
- where: packages/svg/src/stroke/alignedPathStroke.ts:34 (alignedPathCopyXml)
- scenario: Export an open triangle with openFill 'none' and an inner stroke of width { px: 4 } → SVG implicitly closes the clip path and draws ink inside the triangle. The renderer has no fill region to clip that inner stroke to. An outer stroke on the same path loses the ink inside the phantom triangle.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/alignedPathStroke.ts
- size: function
- cause: the clipping silhouette uses the shaft's full path data
- confidence: sure

## An outer pixel-aligned stroke is clipped when the path is scaled down
- where: packages/svg/src/stroke/alignedPathStroke.ts:44 (alignedPathCopyXml)
- scenario: Export a 20×20 rectangle in a group scaled by 0.05 with an outer stroke of width { px: 4 }, and view it at its viewBox scale → the white mask extends only 2.4 screen pixels beyond each edge even though the non-scaling stroke reaches 4 pixels. The visible stroke is cut at the mask boundary.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/alignedPathStroke.ts, packages/svg/src/write/serialize.ts
- size: design
- cause: mask padding is in local units while stroke reach is in screen units
- confidence: sure

## Screen-space marker insets are treated as local path lengths
- where: packages/svg/src/stroke/seatCut.ts:28 (seatCutOf)
- scenario: Export a 20-unit open line in a group scaled by 0.1, with width { px: 4 } and a default end arrow, at the SVG's viewBox scale → the native shaft survives a 12-local-unit cut. The renderer compares the 12-screen-pixel inset against a 2-screen-pixel shaft and draws only the head.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/seatCut.ts, packages/svg/src/stroke/seatedHeads.ts, packages/svg/src/write/pathForm.ts
- size: design
- cause: inset measurement ignores the path's transform
- confidence: sure

## Dash normalization ignores the shaft cuts on multipart paths
- where: packages/svg/src/stroke/resolvedDashes.ts:37 (pathDashes)
- scenario: Export two open lines of length 60,000, each with width 4, a 1-unit dash and 1-unit gap, and end arrows sized at 4,000 units → SVG's prepass sees 120,000 units and drops the pattern as solid. The renderer deducts the two 12,000-unit arrow insets and keeps the dash pattern over the resulting 96,000 units.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/resolvedDashes.ts
- size: function
- cause: a single-subpath seating helper supplies the length for every path
- confidence: sure

## Trimming a rounded corner can turn one mid marker into two
- where: packages/svg/src/stroke/trimmedStroke.ts:49 (withTrimDrawn)
- scenario: Trim the first quarter off a three-leg polyline while leaving a rounded interior corner wholly visible, with a mid arrow and an opaque stroke → trimmedPath materializes the rounded corner as curve commands and loses its authored-vertex mapping. The SVG writer uses native marker-mid at both ends of the curve. The renderer places one arrow halfway along the corner.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/trimmedStroke.ts, packages/svg/src/stroke/outlinedStroke.ts
- size: function
- cause: native trim flattens authored corner identity into command vertices
- confidence: sure

## Rounded-corner mid markers multiply after an SVG round trip
- where: packages/svg/src/stroke/midMarks.ts:19 (midsNeedOwnPath)
- scenario: Export an untrimmed path with one rounded interior corner and a mid arrow, import it, and export again → the first export draws one arrow on a separate carrier. Import discards that carrier and restores markerMid on the corner-expanded path. The second export no longer recognizes a cut corner and attaches arrows to both curve endpoints.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/midMarks.ts, packages/svg/src/stroke/strokeOutlineSvg.ts, packages/svg/src/write/serialize.ts, packages/svg/src/read/parseLeaf.ts
- size: design
- cause: the private marker reference survives but its authored placement information does not
- confidence: sure

## The mid-marker carrier can lose its tangent at translated coordinates
- where: packages/svg/src/stroke/midMarks.ts:36 (midSitesPath)
- scenario: Use PathBuilder to place a small rounded elbow around (100000000, 100000000), for example in a locally zoomed map, with a mid arrow at a roughly 45-degree turn → the original path's origin preserves local detail. The carrier forces a zero origin, so Float32 storage rounds the one-unit lead and tail into the same point as the marker site, losing the intended orientation and moving the site.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/midMarks.ts
- size: line
- cause: forced zero origin on a path built from world coordinates
- confidence: sure

## A rounded path can draw inherited mid markers both on its shaft and on its carrier
- where: packages/svg/src/stroke/strokeOutlineSvg.ts:259 (privateMidMarker)
- scenario: A rounded path takes its stroke, including markerMid, from a parent SvgGroupNode → the shaft moves its own marker-mid into the private namespace, and its inheritance flag remains active. The parent's SVG marker-mid therefore applies to the shaft's expanded corner vertices while the carrier draws the intended marker separately.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/strokeOutlineSvg.ts, packages/svg/src/write/serialize.ts
- size: line
- cause: moving the attribute to the private namespace does not cancel inherited marker-mid
- confidence: sure

## Trimming a copied path can drop its source's SVG decoration
- where: packages/svg/src/stroke/trimmedStroke.ts:60 (withTrimDrawn)
- scenario: Serialize a filled copied path with its own id, copyOf naming the source, and a partial stroke trim. Supply decorate.attrsOf for the source id alone → trim produces a group carrying the copy's id but no copyOf, so direct serializeSvg omits the decoration that would otherwise apply to the copy.
- evidence: read
- severity: low
- fix: packages/svg/src/stroke/openSubpathFill.ts
- size: line
- cause: the drawing group drops copyOf
- confidence: sure

## An outer pixel-aligned stroke can disappear when its gradient has a zero-height bounding box
- where: packages/svg/src/stroke/alignedPathStroke.ts:35 (alignedPathCopyXml)
- scenario: Export a horizontal line with a 4-pixel outer stroke and a bounds-relative linear gradient running left to right → the copy retains the objectBoundingBox paint server, which SVG ignores on the line's zero-height geometry. Weasel resolves that gradient along the line and paints the outer stroke across its full ribbon.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/alignedPathStroke.ts, packages/svg/src/write/serialize.ts
- size: function
- cause: the non-scaling copy bypasses paint conversion on degenerate bounds
- confidence: sure

## Translucent mid markers darken the stroke at rounded corners
- where: packages/svg/src/stroke/outlinedStroke.ts:43 (strokedInParts)
- scenario: Export a single rounded elbow with a mid arrow painted in the line's semitransparent RGBA color → the writer puts the shaft and marker carrier in separate SVG paths, so their overlapping ink composites twice. The renderer unions the line-painted arrow with the shaft before applying that color.
- evidence: read
- severity: medium
- fix: packages/svg/src/stroke/outlinedStroke.ts
- size: function
- cause: the split-stroke test omits the separate mid-marker carrier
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
