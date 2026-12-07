## Shrink-to-fit text keeps its original inherited stroke width
- where: packages/svg/src/textModes.ts:111 (settled)
- scenario: Export a text node with a painted node-level stroke and a box narrow enough for fit="shrink" to take effect. The glyph size and run strokes shrink, but the node-level stroke keeps its original width in the live output and in the outlines. bakeTextFit computed the scaled stroke already.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: baked stroke omitted from returned node
- confidence: sure

## Automatic text bounds can throw on a long styled document
- where: packages/svg/src/textBounds.ts:28 (textInkBox)
- scenario: Serialize a text node with 200,000 runs, such as a long syntax-highlighted listing, using the automatic viewBox. Passing every run's stroke reach as a separate Math.max argument exceeds the engine's call argument limit and aborts export, even when none of the runs has a stroke.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded argument spread
- confidence: sure

## Automatic viewBox crops non-scaling text strokes inside a scaled-down frame
- where: packages/svg/src/textBounds.ts:36 (strokeReach)
- scenario: Export text with a centered round-join stroke of width {px: 10} inside a group scaled to 0.2, with a measured line reaching the edge of its box. The untransformed text bounds grow by five units, then the group shrinks that margin to one unit. SVG writes vector-effect="non-scaling-stroke", so the paint still extends five units at the output scale and can be clipped.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeBounds.ts
- size: function
- cause: pixel stroke included before affine mapping
- confidence: sure

## Converting text to outlines drops its element ID
- where: packages/svg/src/textOutlines.ts:29 (svgTextOutlines)
- scenario: Export a painted text node with id="title" using outline mode. Its replacement group copies opacity, visibility and metadata, but the exported element no longer has the title ID, so an external fragment link or selector targeting it stops resolving. The same loss occurs when embed mode falls back to outlines.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted ID on replacement group
- confidence: sure

## Live text without a measured layout fails to position CRLF line breaks
- where: packages/svg/src/tspanLines.ts:60 (linesXml)
- scenario: Serialize a text node containing "First\r\nSecond" without a text layout callback. The split leaves CR in the first span, where escapeText writes it as a character reference. It appears as an extra character before the encoded line break on import. For "First\rSecond" there is no positioned second span at all, although text layout treats the CR as a hard break.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hard-break splitter omits CR and CRLF
- confidence: sure

## Explicit text line counts disappear when adjacent baselines coincide
- where: packages/svg/src/tspanLines.ts:129 (LineTracker.startsLine)
- scenario: Read weasel-authored text with a positioned tspan on the same baseline and data-weasel-lines="2", as can be emitted for blank lines at zero pitch or when a tiny pitch rounds to zero. The early return bypasses the explicit count and loses both breaks.
- evidence: read
- severity: low
- fix:
- size: function
- cause: geometry check precedes explicit line count
- confidence: sure

## Uneven line pitch averages spans without weighting their blank lines
- where: packages/svg/src/tspanLines.ts:149 (LineTracker.lineHeight)
- scenario: Import 10-unit text whose first visible line is at y=0, followed by y=10 and then y=50 with data-weasel-lines="2". The recorded pitches are 10 and 20, so the three reconstructed line steps occupy 45 units. The mean across all three steps should keep the authored 50-unit baseline span.
- evidence: read
- severity: low
- fix:
- size: function
- cause: each tspan receives equal weight regardless of step count
- confidence: sure

## An embedded default sans-serif face is unreachable from the exported text
- where: packages/svg/src/textModes.ts:82 (withTextMode)
- scenario: Register embeddable font bytes under the default family sans-serif and export a node with no fontFamily in embed mode. The CSS rule declares the named family "sans-serif", but the text requests the unquoted generic sans-serif. A reader uses its system generic face instead of the included font file.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeText.ts
- size: function
- cause: generic family used as an embedded named-face alias
- confidence: sure

## Embedded fallback variants suppress the canvas's synthetic styling
- where: packages/svg/src/textModes.ts:41 (embeddingOf)
- scenario: Export italic text in embed mode using a family with a regular atlas and embeddable regular outlines whose variant resolver supplies synthetic italic. The bytes of the upright face are declared as the exact italic face, so the browser selects them without synthesizing a slant. The canvas draws slanted glyphs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic variant flags discarded when embedding fallback bytes
- confidence: sure

## Nested glyph positioning slices through the wrong characters across xml:space overrides
- where: packages/svg/src/textWhitespace.ts:34 (KeptChars.take)
- scenario: Read <text><tspan rotate="0 10 20 30 40">A<tspan xml:space="preserve">  B</tspan>C</tspan></text>. The two preserved spaces both remain in the text, but the outer collapsing counter advances only one slot for them. The final C gets 30 degrees instead of 40.
- evidence: read
- severity: medium
- fix: packages/svg/src/nestedTspans.ts
- size: function
- cause: counter uses a single whitespace mode for an entire subtree
- confidence: sure

## Empty tspans reposition following text during import
- where: packages/svg/src/tspanLines.ts:127 (LineTracker.startsLine)
- scenario: Import <text x="0" y="20">A<tspan dy="40"/>B</text>. The empty unmarked tspan has no glyph to move in SVG. The tracker still moves down 40 units, which becomes a baseline shift on B when its run is read.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: positioning applied before checking whether a tspan carries text or a stored break
- confidence: sure

## Finite transform arguments can produce an infinite or NaN matrix
- where: packages/svg/src/transform.ts:113 (parseTransform)
- scenario: Import an SVG element with transform="scale(1e200) scale(1e200)". Each number passes the finite check, but the composed diagonal is infinite. The parser returns that matrix silently, allowing subsequent point mapping to produce non-finite geometry instead of rejecting the transform.
- evidence: read
- severity: low
- fix:
- size: line
- cause: affine product unchecked after numeric validation
- confidence: sure

## Slight scaling is discarded when a leaf transform passes the rotation test
- where: packages/svg/src/transform.ts:155 (decomposeRotation)
- scenario: Import <rect x="-50000" y="-50000" width="100000" height="100000" transform="scale(1.00004)"/>. The determinant differs from 1 by about 0.00008, so the matrix passes as a rotation of zero radians around the origin. The rectangle retains its original edges rather than expanding two units on each side.
- evidence: read
- severity: low
- fix: packages/svg/src/parse.ts, packages/svg/src/placeBox.ts
- size: function
- cause: fixed matrix tolerance ignores displacement over the geometry's extent
- confidence: sure

## Marked outlined strokes can restart a global trim in each subpath
- where: packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)
- scenario: Export a variable-width stroke with an end marker on two open line subpaths of the same length, using trim.start=0.5. The intended trim leaves the second line whole and drops the first. The outline bypass leaves the trim on the compound path, and pathAsSvgDraws then copies it onto both marker-bearing subpaths. Both lines are drawn from their halfway points.
- evidence: read
- severity: medium
- fix: packages/svg/src/openSubpathFill.ts, packages/svg/src/serialize.ts
- size: function
- cause: compound trim deferred past per-subpath splitting
- confidence: sure

## Outlined trimmed strokes reopen with the entire stroke visible
- where: packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)
- scenario: Export an open variable-width stroke on a single line with trim.start=0.5 and import the result. The visible outline shows half the line, but the original path is emitted whole with no trim metadata. The importer discards the drawn outline and restores the stroke from the whole path, so the hidden half reappears.
- evidence: read
- severity: medium
- fix: packages/svg/src/strokeOutlineSvg.ts
- size: function
- cause: outline-only trim is absent from the editable SVG representation
- confidence: sure

## Automatic direction uses the first paragraph's anchor for every paragraph
- where: packages/svg/src/textAnchor.ts:8 (svgDirection)
- scenario: Export unmeasured text with align="start", direction="auto", and an English paragraph followed by a Hebrew paragraph. Canvas layout chooses the left edge for English and the right edge for Hebrew. The SVG export resolves direction once and gives every line the same left-edge anchor and LTR paragraph direction.
- evidence: read
- severity: medium
- fix: packages/svg/src/serializeText.ts, packages/svg/src/tspanLines.ts
- size: function
- cause: paragraph-local direction collapsed to a single node-wide value
- confidence: sure

## Square dash caps can extend past the automatic text viewBox
- where: packages/svg/src/textBounds.ts:38 (strokeReach)
- scenario: Export a tightly boxed glyph with a dashed, centered stroke, square caps and round joins. A dash ending on a diagonal can project beyond half the stroke width along a box axis, up to half the width times the square root of two. The automatic margin allows only half the width, which can crop cap corners.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stroke reach accounts for joins but omits cap projection
- confidence: sure

## A long blank run exports a line count the importer refuses
- where: packages/svg/src/tspanLines.ts:54 (linesXml)
- scenario: Export text formed by joining two sections with 10,001 newlines, without a measured layout. One tspan states 10,001 line steps. On reimport the reader warns and collapses the entire gap to one newline because the value exceeds MAX_STATED_LINES.
- evidence: read
- severity: low
- fix: packages/svg/src/laidLines.ts
- size: function
- cause: writer emits counts above its reader's limit
- confidence: sure

## SVG import applies transform functions with invalid capitalization
- where: packages/svg/src/transform.ts:102 (parseTransform)
- scenario: Import an element with transform="Scale(2)". SVG transform function names in the attribute are case-sensitive. The parser lowercases the token and scales the object instead of ignoring the invalid list and warning.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case-sensitive transform names normalized before validation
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

<!-- done: 19 findings, files read: 10 -->
