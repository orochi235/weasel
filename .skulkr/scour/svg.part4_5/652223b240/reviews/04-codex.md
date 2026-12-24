## A CRLF split across styled runs exports as two line breaks
- where: packages/svg/src/tspanLines.ts:88 (linesXml)
- scenario: Export live text with runs `[{text: 'A\r', bold: true}, {text: '\nB'}]`. Text layout treats CRLF across run boundaries as one break. The exporter splits each piece independently, counts two steps, and places B two pitches below A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hard break detection resets at each styled piece
- confidence: sure

## Empty spacer tspans lose most of the visual offset of a long blank stretch
- where: packages/svg/src/tspanLines.ts:70 (linesXml)
- scenario: Export A followed by 10,001 line breaks and B. The 10,000-line offset goes on an empty tspan, whose dy a browser skips. B's tspan advances only one pitch even though the private metadata imports all 10,001 breaks.
- evidence: read
- severity: low
- fix: packages/svg/src/tspanLines.ts, packages/svg/src/readRuns.ts
- size: function
- cause: the visible displacement is split across glyphless elements
- confidence: sure

## A nonuniform group transform gives trimmed screen dashes the wrong phase on rounded paths
- where: packages/svg/src/trimmedStroke.ts:64 (phasedForRoot)
- scenario: Put a rounded polygon with a dashed `{ px: 2 }` stroke and a trim starting beyond the first rounded corner under a group scaled 2× horizontally. The cut is on the locally resolved corner, but the phase is measured on a new corner resolved using the transform's mean scale. SVG draws the original corner stretched by the group, so the dashes start at the wrong point in their pattern.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: corners are resolved after transforming their radius specs
- confidence: sure

## Outlining animated text leaves fill tracks on a group whose glyphs set their own fill
- where: packages/svg/src/textOutlines.ts:31 (svgTextOutlines)
- scenario: Export text with loaded outlines and a red-to-blue `label.fill` SMIL track using `text: 'outline'`. The animation writer attaches the track to the group named label. Each glyph path has its own explicit fill, so the group animation leaves the glyphs red throughout, without the warning used for unsupported tracks.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts
- size: design
- cause: paint animation still targets the pre-outline text id
- confidence: sure

## Framed path types accept a second transform the SVG writer discards
- where: packages/svg/src/types.ts:116 (SvgPathNode)
- scenario: A typed caller spreads a parsed skewed, stroked path and sets `rotation: Math.PI / 4` to rotate it for export. The parsed path already has `frame`. The type accepts both fields even though the serializer destructures away the rotation when wrapping the frame, so the requested turn is lost.
- evidence: read
- severity: low
- fix: packages/svg/src/framedWrite.ts
- size: design
- cause: mutually exclusive transforms are declared as independent optional fields
- confidence: sure

## Outlines of unevenly scaled text trim a screen-width stroke along the stretched glyph
- where: packages/svg/src/textOutlines.ts:35 (svgTextOutlines)
- scenario: Outline a glyph with a solid screen-width stroke, a fractional trim, and a text transform that doubles x and leaves y alone. For a glyph contour with both horizontal and vertical spans, the half-length point after stretching differs from the transformed half-length point of the local contour. The path is already stretched, and `needsFrame` drops its frame for this stroke, so the exporter cuts at the stretched contour's half-length point.
- evidence: read
- severity: low
- fix: packages/svg/src/framedPath.ts
- size: function
- cause: a screen-width stroke is treated as frame-independent even when its trim uses local geometry
- confidence: likely

## Files read

packages/svg/src/textOutlines.ts
packages/svg/src/textWhitespace.ts
packages/svg/src/transform.ts
packages/svg/src/transformTarget.ts
packages/svg/src/trimmedStroke.ts
packages/svg/src/tspanLines.ts
packages/svg/src/types.ts

<!-- done: 6 findings, files read: 7 -->
