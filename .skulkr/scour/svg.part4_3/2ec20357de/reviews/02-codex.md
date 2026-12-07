## Embedded fonts declared under generic names or whole CSS family lists are bypassed
- where: packages/svg/src/textModes.ts:121 (fontFacesXml)
- scenario: Export text with the default `sans-serif` and a loaded embeddable fallback. The rule defines the custom family `"sans-serif"`, while the text uses the unquoted generic keyword and the browser selects its system sans-serif instead. Likewise, a family list such as `Brand, sans-serif` is emitted on the text as separate choices but defined in the rule as one literal name. The live text should select the embedded face.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeText.ts
- size: design
- cause: the embed path quotes the entire requested family expression as a single CSS name without changing the text's selector
- confidence: sure

## Embedding a substitute regular face under a bold or italic descriptor loses synthesis
- where: packages/svg/src/textModes.ts:40 (embeddingOf)
- scenario: Request bold text from a loaded embeddable family with only a regular variant, where `cachedFontVariant` resolves regular with synthetic bold. Export registers the unmodified regular bytes as a weight-700 face. The browser matches those bytes as its exact bold face and draws regular glyphs, although the canvas thickens them.
- evidence: read
- severity: medium
- fix: packages/svg/src/textModes.ts
- size: function
- cause: the resolved face's synthesis flags are discarded and the bytes are relabeled with the requested descriptors
- confidence: sure

## Converting text to outlines drops its SVG id
- where: packages/svg/src/textOutlines.ts:29 (svgTextOutlines)
- scenario: Serialize a text node with `id: 'caption'` in outline mode with loaded glyph outlines. The emitted group has no `id="caption"`, so a fragment link to the caption no longer resolves and a decoration configured for that id never runs. The replacement group should keep the source id.
- evidence: read
- severity: medium
- fix: packages/svg/src/textOutlines.ts
- size: line
- cause: replacement group copies opacity, visibility and metadata but omits id
- confidence: sure

## Automatic viewBox calculation throws on a text node with many runs
- where: packages/svg/src/textBounds.ts:28 (textInkBox)
- scenario: Export a large syntax-highlighted text block with 200,000 short styled runs and no explicit viewBox. The bounds pass spreads one argument per run into `Math.max`, exceeding the JavaScript engine's argument limit and aborting the export. The reach should be accumulated across the runs.
- evidence: read
- severity: low
- fix: packages/svg/src/textBounds.ts
- size: line
- cause: an unbounded spread into a function call
- confidence: sure

## Automatic viewBox uses typographic boxes and clips shifted or overhanging glyphs
- where: packages/svg/src/textBounds.ts:21 (textInkBox)
- scenario: Export a text node with a tight box and a supplied measured layout for a run raised several em by `baselineShift`. Its glyphs draw above the line's typographic top. The viewBox uses only the line boxes and the node box, so it excludes that ink. The same issue reaches italic overhangs outside a line's advance width.
- evidence: read
- severity: medium
- fix: packages/svg/src/textBounds.ts
- size: function
- cause: typographic line bounds stand in for glyph and decoration extents
- confidence: sure

## Round-trip normalization hides changes to an open path's fill behavior
- where: packages/svg/src/testing/roundTrip.ts:87 (normalizeOutline)
- scenario: Normalize two identical open triangular paths with a solid fill, one with `openFill: 'close'` and one with `openFill: 'none'`. One paints a triangle and the other leaves it empty, yet the normalized nodes compare equal, so the comparison can miss that rendering change. Corner specifications are omitted by the same helper.
- evidence: read
- severity: low
- fix: packages/svg/src/testing/roundTrip.ts
- size: function
- cause: normalization projects the path onto commands, coordinates and fill rule alone
- confidence: sure

## Nested tspans count positioning entries under the wrong whitespace mode
- where: packages/svg/src/textWhitespace.ts:33 (KeptChars.take)
- scenario: In `<text>a <tspan rotate="0 10 20 30 40"><tspan xml:space="preserve">  b</tspan><tspan>c</tspan></tspan></text>`, the two preserved spaces and b take three positions in the outer tspan's rotate list. The counter is initialized for the outer tspan's default mode and counts only b after the preceding space, so c takes 10 degrees instead of 30.
- evidence: read
- severity: medium
- fix: packages/svg/src/nestedTspans.ts
- size: design
- cause: a single preserve flag governs all character data instead of following the mixed subtree
- confidence: sure

## Empty tspans move subsequent text to a phantom line
- where: packages/svg/src/tspanLines.ts:123 (LineTracker.startsLine)
- scenario: Import `<text>A<tspan x="0" dy="20"/><tspan>B</tspan></text>`. The empty tspan places no glyph in SVG, so B follows A on the same line. The tracker moves the pen and opens a line for the empty element, and the importer produces `A\nB`.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: positioning applies to an empty span without checking for an explicit weasel line count
- confidence: sure

## Mixed line pitches are averaged per tspan and change the block height
- where: packages/svg/src/tspanLines.ts:149 (LineTracker.lineHeight)
- scenario: With a 10-unit font, start at y=0, move down 30 with `data-weasel-lines="3"`, then move down 30 more for one line. The last line started at y=60. The tracker averages the two spans' per-line pitches as (10 + 30) / 2 and reconstructs four steps of 20, placing the last line at y=80. A per-line weighted mean would keep the original span.
- evidence: read
- severity: low
- fix: packages/svg/src/tspanLines.ts
- size: function
- cause: each measured pitch has equal weight regardless of how many lines it covers
- confidence: sure

## Live text export leaves CRLF and other hard line breaks inside an SVG line
- where: packages/svg/src/tspanLines.ts:60 (linesXml)
- scenario: Export Windows clipboard text `A\r\nB` without a measured layout. The split removes LF but leaves CR in the first line, emitted as `&#13;`, although the layout treats CRLF as one break. A bare CR or U+2028 between A and B gets no line-opening tspan at all. The live export should use the same hard break rules as the layout-backed export.
- evidence: read
- severity: medium
- fix: packages/svg/src/laidLines.ts
- size: function
- cause: hard-break detection differs between the two text export paths
- confidence: sure

## The line writer emits break counts the importer replaces with one
- where: packages/svg/src/tspanLines.ts:54 (linesXml)
- scenario: Export a text node containing A, 10,001 newlines and B. The exporter writes those breaks as one `data-weasel-lines="10001"` tspan, but the importer rejects counts above 10,000 and reads one newline. This also affects a long trailing break sequence.
- evidence: read
- severity: low
- fix: packages/svg/src/tspanLines.ts
- size: design
- cause: the writer can emit counts beyond the reader's per-tspan bound
- confidence: sure

## Small scales are rounded to zero when a matrix is serialized
- where: packages/svg/src/transform.ts:180 (formatMatrix)
- scenario: Serialize a group that maps child artwork spanning 100,000,000 source units through a horizontal scale of 0.0000004. Its child should span 40 document units, but the emitted matrix rounds the scale to zero and collapses the artwork. Large-coordinate source drawings can use small coefficients without having small visible effects.
- evidence: read
- severity: low
- fix: packages/svg/src/transform.ts
- size: line
- cause: fixed decimal precision for affine coefficients
- confidence: sure

## Near-unit scaling can be silently discarded as a pure rotation
- where: packages/svg/src/transform.ts:159 (decomposeRotation)
- scenario: Parse a rect centered at the origin and 100,000 units wide with `transform="scale(1.00004)"`. The determinant is within 0.0001 of one and the pivot requires no translation, so the helper returns angle zero and the parser leaves the width at 100,000 instead of 100,004.
- evidence: read
- severity: low
- fix: packages/svg/src/parse.ts, packages/svg/src/placeBox.ts
- size: function
- cause: a fixed coefficient tolerance accepts visible geometry changes as rotation
- confidence: sure

## A pixel-width trimmed dash restarts at the wrong phase under SVG scaling
- where: packages/svg/src/trimmedStroke.ts:58 (strokeRuns)
- scenario: Export a dashed non-scaling stroke with `width: { px: 2 }`, dash [10, 10], and a trim starting 10 document units into a horizontal segment. With an explicit viewport at 2 pixels per document unit, the cut occurs 20 pixels into the original dash pattern, at the start of an on segment. The emitted non-scaling stroke instead uses dash offset 10 and starts in the off segment.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts, packages/svg/src/strokeAttrs.ts
- size: design
- cause: a trim distance measured in user space is added directly to a non-scaling dash offset
- confidence: sure

## A single SVG text direction loses per-paragraph auto alignment
- where: packages/svg/src/textAnchor.ts:7 (svgDirection)
- scenario: With bidi registered, export auto-direction text containing an English paragraph followed by a Hebrew paragraph, with `align: 'start'` and no supplied layout. The canvas anchors the first paragraph at the left and the second at the right. Export infers LTR from the first paragraph and uses the same left-hand start anchor for the second, so the Hebrew line lands on the wrong edge.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeText.ts, packages/svg/src/tspanLines.ts
- size: design
- cause: one base direction and anchor are used for all paragraphs
- confidence: sure

## A transformed text box shrinks the bounds of its non-scaling stroke
- where: packages/svg/src/textBounds.ts:28 (textInkBox)
- scenario: Export live text with a round-join stroke of `width: { px: 8 }` inside a group scaled to 0.25, with the text filling its box and no explicit viewBox. Bounds add four local units and then scale them to one root unit. The output uses a non-scaling stroke whose reach is four root units at the default viewport scale, so the viewBox can crop it.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeBounds.ts
- size: function
- cause: screen-space stroke reach is applied before the geometry transform
- confidence: sure

## The default viewBox crops unwrapped text that exceeds its box
- where: packages/svg/src/textBounds.ts:19 (textInkBox)
- scenario: Serialize a narrow text box containing a long unwrapped label with the default options. The SVG text draws the full label in one line, but without a caller-provided layout the viewBox ends at the box's right edge. The default export can cut off most of the label.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: function
- cause: the default bounds path falls back to the authored box even for overflowing text
- confidence: sure

## Files read

packages/svg/src/testing/roundTrip.ts
packages/svg/src/textAnchor.ts
packages/svg/src/textBounds.ts
packages/svg/src/textLang.ts
packages/svg/src/textModes.ts
packages/svg/src/textOutlines.ts
packages/svg/src/textWhitespace.ts
packages/svg/src/transform.ts
packages/svg/src/trimmedStroke.ts
packages/svg/src/tspanLines.ts

<!-- done: 17 findings, files read: 10 -->
