## Outline export drops the text element's ID
- where: packages/svg/src/textOutlines.ts:29 (svgTextOutlines)
- scenario: Export a text node with loaded outlines and id "title" in outline mode. Its replacement group has no id, so the SVG no longer contains the target for references to #title.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ID omitted when constructing the replacement group
- confidence: sure

## Embedded fallback fonts are declared under names the text cannot match
- where: packages/svg/src/textModes.ts:121 (fontFacesXml)
- scenario: Embed text whose font-family is "Missing, Installed" with an embeddable resolved outline for Installed. The text emits a CSS family list, but the face rule quotes the full list as one literal family name. The SVG reader never selects the embedded face for either entry. The same mismatch occurs when a generic such as sans-serif resolves to an embeddable face and the rule declares a quoted literal family named sans-serif.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeText.ts
- size: function
- cause: requested family expression used as a literal face name
- confidence: likely

## Outlining rotated text rotates its document-space gradient
- where: packages/svg/src/textOutlines.ts:25 (svgTextOutlines)
- scenario: Outline a rotated text node with a world-space gradient running left to right across the page. The glyphs should turn while the gradient stays horizontal, as it does on ordinary path leaves. The exporter maps the gradient endpoints through the text's pose along with its glyphs. It does the same to a document-space stroke paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local and document-space paints share the same pose mapping
- confidence: sure

## Embedding a substituted face suppresses synthetic bold and italic
- where: packages/svg/src/textModes.ts:80 (withTextMode)
- scenario: Request italic on a registered family with only an embeddable upright face. The canvas shears the upright glyphs using the variant's synthetic italic flag. Export declares the upright bytes as an italic face, so the browser matches them directly and displays upright glyphs. The same problem applies when a regular face stands in for synthetic bold.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resolved bytes advertised at requested weight and style
- confidence: sure

## Automatic live-text bounds can crop glyph ink outside its line box
- where: packages/svg/src/textBounds.ts:20 (textInkBox)
- scenario: Export tightly sized live text with a supplied layout and an italic glyph that overhangs its closing caret, or a glyph that extends above the typographic line after a baseline shift. The automatic viewBox uses line and caret bounds, which can be smaller than the visible glyph. A stroke allowance around those bounds still omits the original overhang.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: typographic line extents substituted for ink extents
- confidence: sure

## Shrinking a text transform also shrinks the viewBox allowance for a pixel stroke
- where: packages/svg/src/textBounds.ts:28 (textInkBox)
- scenario: Export text fitted tightly to its box with a round 12px stroke beneath a group scaled to 0.25. The bounds expand by six units before the scale, yielding a 1.5-unit margin. The emitted non-scaling stroke still extends six units and can be cropped.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeBounds.ts
- size: function
- cause: non-scaling and local stroke margins combined before transforming the bounds
- confidence: sure

## Automatic text bounds throw for long lists of styled runs
- where: packages/svg/src/textBounds.ts:28 (textInkBox)
- scenario: Serialize a large imported or generated text node with 200,000 styled runs and no explicit viewBox. The spread into Math.max exceeds common JavaScript engines' argument limit and aborts export, even when none of the runs has a stroke.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded argument spread
- confidence: sure

## Unmeasured export leaves carriage-return and Unicode hard breaks in one SVG text chunk
- where: packages/svg/src/tspanLines.ts:60 (linesXml)
- scenario: Export clipboard text "A\r\nB" or "A\u2028B" without a text layout. Text layout treats each separator as one hard break. The serializer splits only at LF, VT and FF. CRLF leaves a CR on the first chunk and the Unicode separator receives no new line position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback line splitting uses an incomplete hard-break grammar
- confidence: sure

## Explicit line breaks disappear when consecutive baselines coincide
- where: packages/svg/src/tspanLines.ts:129 (LineTracker.startsLine)
- scenario: Export live text "\nA" with lineHeight 0 and no measured layout. The opening tspan declares one break and has no vertical displacement. Import exits before reading the declared break, producing "A". Likewise a serialized "A\nB" with zero pitch omits the single-line count and comes back without a break.
- evidence: read
- severity: low
- fix:
- size: function
- cause: break recognition depends on geometrical displacement even for explicitly serialized lines
- confidence: sure

## Export can emit a blank-line count that its own importer discards
- where: packages/svg/src/tspanLines.ts:54 (linesXml)
- scenario: Serialize text containing 10,001 consecutive newlines between two labels. The exporter writes the full count on one tspan. Its reader caps that attribute at 10,000 and substitutes one break, changing the text and inferred pitch on re-import.
- evidence: read
- severity: low
- fix: packages/svg/src/laidLines.ts
- size: function
- cause: writer and reader use different limits for a single line count
- confidence: sure

## Nested positioning lists misindex glyphs across a whitespace-mode override
- where: packages/svg/src/textWhitespace.ts:33 (KeptChars.take)
- scenario: Import <text><tspan rotate="10 20 30 40 50">A<tspan xml:space="preserve">  B</tspan>C</tspan></text>. The outer positioning counter counts the nested text using the outer collapsing mode, so C gets the fourth rotation even though the preceding A, two preserved spaces and B consume four slots. C should receive the fifth.
- evidence: read
- severity: medium
- fix: packages/svg/src/nestedTspans.ts
- size: function
- cause: positioning counter uses a fixed whitespace mode across descendants
- confidence: sure

## Finite transform arguments can yield a nonfinite matrix without a warning
- where: packages/svg/src/transform.ts:113 (parseTransform)
- scenario: Import a shape with transform="scale(1e200) scale(1e200)". Both arguments pass the finite-number check, but composing the scales overflows. The parser returns a matrix with infinite coefficients instead of ignoring the unusable transform with a warning, allowing nonfinite coordinates into the imported geometry.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no finite check after multiplying transforms
- confidence: sure

## Empty positioned spans move the imported text pen
- where: packages/svg/src/tspanLines.ts:127 (LineTracker.startsLine)
- scenario: Import <text>A<tspan x="0" dy="20"></tspan>B</text>. The empty span positions no SVG character, so B follows A on the same baseline. The tracker opens a new line for the empty span and puts B on it, turning the label into two lines.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: positioning applied to a span with no glyphs or explicit line count
- confidence: sure

## A horizontal reposition after a raised span creates a spurious line break
- where: packages/svg/src/tspanLines.ts:129 (LineTracker.startsLine)
- scenario: Import <text>A<tspan dy="-5">B</tspan><tspan x="30">C</tspan></text>. C stays on B's raised baseline and only resets its horizontal position. The tracker compares the already-raised pen with the original baseline and turns the x-only change into a line break before C.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: line detection tests the resulting baseline offset without checking for a vertical move
- confidence: sure

## Averaging uneven line pitch treats a multi-line step as one sample
- where: packages/svg/src/tspanLines.ts:149 (LineTracker.lineHeight)
- scenario: A positioned text steps 20 units over two declared line breaks and then 30 units over one. The mean pitch comes out to 20 because pitches 10 and 30 get equal weight, giving 60 units from first to last baseline. A uniform pitch that preserves the original span is 50 divided by three.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-span pitch averaged without weighting by its line count
- confidence: sure

## Trimmed pixel-unit dashes take their phase from unscaled path length
- where: packages/svg/src/trimmedStroke.ts:58 (strokeRuns)
- scenario: Export a 100-unit horizontal path inside a scale(2) group with a pixel-width stroke, dash pattern [10, 10], and trim starting at 0.15. Its non-scaling dash pattern should advance by 30 units before the cut in the SVG viewport. The exporter supplies 15 as the phase, so the first visible dash starts at a different position.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts
- size: design
- cause: trim phase measured in local coordinates and used with viewport-unit dashes
- confidence: likely

## Round-trip normalization flags sub-micro-unit differences as regressions
- where: packages/svg/src/testing/roundTrip.ts:70 (round)
- scenario: Round-trip an image whose x is 0.0004999. Serialization rounds that coordinate to 0.0005, a change of 0.0000001. Independent rounding to three decimals puts the original at 0 and the result at 0.001, causing a golden comparison failure despite the intended tolerance for serializer precision.
- evidence: read
- severity: low
- fix:
- size: function
- cause: comparing independently quantized values rather than the magnitude of their difference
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
