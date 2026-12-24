## Trimmed rotated paths can inherit an ancestor's fill instead of their resolved fill
- where: packages/svg/src/trimmedStroke.ts:38 (withTrimDrawn)
- scenario: Serialize a rotated filled path with a trimmed stroke and inherits.fill set. The one-child shortcut strips inheritance, but the grouped path passes the original node to drawsAsGroup, which marks the fill child as inheriting again. When the resolved fill is a box-relative gradient that differs from the enclosing group's serialized gradient frame, the child uses the group's gradient rather than stating its resolved fill.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: original inheritance reused when grouping
- confidence: likely

## CSS transform composition is documented in reverse
- where: packages/svg/src/transform.ts:12 (multiply)
- scenario: Following the documentation, a caller uses multiply(translate, scale) to translate x=1 by 10 and then scale by 2. The actual composition yields 12 instead of 22 because the right operand acts first.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reversed composition documentation
- confidence: sure

## CSS transform detection swallows paint tracks on IDs containing a CSS-like suffix
- where: packages/svg/src/transformTarget.ts:12 (transformSplit)
- scenario: An SVG element with id="logo.transform.css:mark" animates opacity. Its parsed track "logo.transform.css:mark.opacity" is treated as a CSS transform on "logo" because the candidate type begins with css:. The binder misses the opacity track and the animation writer skips it as a transform.
- evidence: read
- severity: low
- fix: packages/svg/src/cssTransformTrack.ts
- size: function
- cause: prefix-only CSS transform type validation
- confidence: sure

## Collapsed leading whitespace can move the first visible glyph vertically
- where: packages/svg/src/tspanLines.ts:177 (LineTracker.startsLine)
- scenario: Import <text y="10"><tspan x="0" dy="30"> </tspan>A</text> under default whitespace handling. The whitespace-only first tspan is passed as having glyphs and moves the pen to 40 before its text is later stripped. A lands at 40 even though the discarded leading whitespace should leave A at the root baseline of 10.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: glyph presence tested before whitespace collapse
- confidence: sure

## A long blank stretch exports with the wrong visible line spacing
- where: packages/svg/src/tspanLines.ts:76 (linesXml)
- scenario: Export unlaid text containing A, 10,001 newlines, then B. The serializer writes an empty tspan with dy for 10,000 lines and a tspan with B and dy for one line. The private reader restores the count, but a browser ignores the empty tspan's dy and places B just one line below A.
- evidence: read
- severity: low
- fix:
- size: function
- cause: visible displacement assigned to empty tspans
- confidence: sure

## Split CRLF is drawn as two hard breaks across styled runs
- where: packages/svg/src/tspanLines.ts:88 (linesXml)
- scenario: Serialize native unlaid text with styled runs ending in "A\r" and beginning with "\nB". Canvas text recognizes one CRLF break across the runs. The serializer splits each run independently and emits a two-line dy before B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hard-break tokenization restarts per run
- confidence: sure

## A non-scaling trimmed dash can start at the wrong phase on stretched rounded corners
- where: packages/svg/src/trimmedStroke.ts:64 (phasedForRoot)
- scenario: Put a rounded-corner polygon with a dashed pixel-width stroke under scale(2 1), trimming it so the first visible run starts on or after a rounded corner. The exported path cuts the local resolved curves and the group stretches them, but dash phase is measured on geometry whose stored radius was scaled by the mean and then resolved again in root space. This changes the distance to the cut and shifts the dash pattern.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: corners resolved after the nonuniform transform
- confidence: sure

## Outlining transformed text moves a document-space gradient with its glyphs
- where: packages/svg/src/textOutlines.ts:31 (svgTextOutlines)
- scenario: Export rotated text with outline mode and a linear fill gradient declared in world units. Canvas uses those gradient coordinates in document space as the glyphs rotate. The outline applies the pose frame to both gradient endpoints, rotating the gradient with the glyphs. The same conversion is applied to a world-space stroke paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional pose transform on positioned paint
- confidence: sure

## Path node types accept mutually exclusive rotation and frame values
- where: packages/svg/src/types.ts:116 (SvgPathNode)
- scenario: A caller adds rotation with an object spread to a parsed skewed path that already has frame. The assignment typechecks despite the documented invariant, allowing downstream frame handling to discard the added rotation without a type error.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent optional fields for exclusive representations
- confidence: sure

## Files read

packages/svg/src/textOutlines.ts
packages/svg/src/textWhitespace.ts
packages/svg/src/transform.ts
packages/svg/src/transformTarget.ts
packages/svg/src/trimmedStroke.ts
packages/svg/src/tspanLines.ts
packages/svg/src/types.ts

<!-- done: 9 findings, files read: 7 -->
