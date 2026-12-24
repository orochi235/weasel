## The multiply helper documents transform order backwards
- where: packages/svg/src/transform.ts:12 (multiply)
- scenario: A caller following the helper comment passes a translation by 10 as a and a scale by 2 as b, expecting the origin to land at 20. The re-exported geom helper applies b first and lands it at 10.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: reversed composition contract in the doc comment
- confidence: sure

## A CSS-looking fragment of an element ID swallows ordinary animation targets
- where: packages/svg/src/transformTarget.ts:12 (transformSplit)
- scenario: Animate opacity on an SVG element with id `label.transform.css:accent`. The resulting `label.transform.css:accent.opacity` target splits as a CSS transform on `label` because the suffix starts with `css:`. The animation planner takes its transform branch instead of animating the element's opacity.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssTransformTrack.ts
- size: function
- cause: prefix-only CSS transform type recognition
- confidence: sure

## An explicit full stroke trim makes a filled path fail animated path export
- where: packages/svg/src/trimmedStroke.ts:32 (withTrimDrawn)
- scenario: Export a filled, solid-stroked closed path with a `d` animation and trim `{ start: 0, end: 1 }`. The full trim produces the same stroke geometry, but the helper splits fill and stroke into separate elements. The animation planner's one-path check then drops the geometry track, which exports with the trim omitted.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: full-span trim lowered as a geometry split
- confidence: sure

## A CRLF split across styled runs exports as two line steps
- where: packages/svg/src/tspanLines.ts:88 (linesXml)
- scenario: Export text `A\r\nB` without a supplied layout, with runs `A\r` and `\nB` carrying different styles. The writer scans each run alone and puts B two pitches below A. CRLF is one hard break in the combined text and B belongs one pitch below A.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: hard-break tokenization restarts at run boundaries
- confidence: sure

## A long blank span advances the browser pen by only the last chunk
- where: packages/svg/src/tspanLines.ts:70 (linesXml)
- scenario: Export the 10,001-break A-to-B string used by the local round-trip test at pitch 1. The first 10,000 steps are emitted in an empty tspan, whose dy the browser skips, and B's actual dy is 1. B should draw 10,001 units down even when the metadata count is split for import.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: metadata chunks also divide the visible glyph offset
- confidence: sure

## The path type accepts a rotation that framed export silently discards
- where: packages/svg/src/types.ts:125 (SvgPathNode)
- scenario: A caller constructs a path with a nonuniform frame for its stroke and also supplies the documented rotation around the path center. The object typechecks. During serialization, frame wrapping strips the rotation and emits only the frame, so the additional turn disappears. The documented mutually exclusive states should be reflected in the type.
- evidence: read
- severity: low
- fix: packages/svg/src/framedWrite.ts
- size: design
- cause: mutually exclusive transforms declared as independent optional fields
- confidence: sure

## An explicitly positioned nonbreaking space fails to establish the first baseline
- where: packages/svg/src/tspanLines.ts:153 (LineTracker.land)
- scenario: Import `<text x="0" y="20" dy="10 15">&#160;A</text>`. The nonbreaking space is retained and consumes its positioning entry, landing on baseline 30. The tracker treats it as ignorable whitespace and waits for A at 45 to set the first baseline. As a result A takes no baseline shift and the first character is also laid out at 45 instead of 30.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: Unicode whitespace test includes retained nonbreaking space
- confidence: sure

## Files read

packages/svg/src/textOutlines.ts
packages/svg/src/textWhitespace.ts
packages/svg/src/transform.ts
packages/svg/src/transformTarget.ts
packages/svg/src/trimmedStroke.ts
packages/svg/src/tspanLines.ts
packages/svg/src/types.ts

<!-- done: 7 findings, files read: 7 -->
