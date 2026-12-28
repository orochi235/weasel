## Empty xml:lang on a tspan leaves inherited Turkish casing active
- where: packages/svg/src/textRead/readRuns.ts:354 (readTspanRun)
- scenario: In `<text xml:lang="tr" style="text-transform:uppercase"><tspan xml:lang="">i</tspan></text>` the span explicitly clears its language. The importer omits the run's language override and the text engine uppercases it to Turkish İ instead of default I.
- evidence: read
- severity: medium
- size: line
- cause: truthiness check drops explicit empty language
- confidence: sure

## Position measurement treats a stated zero-pitch line break as continuation
- where: packages/svg/src/textRead/readRuns.ts:166 (lineOpenings)
- scenario: With a loaded face, import `<text x="20" text-anchor="middle">ABC<tspan x="200" dy="0" data-weasel-lines="1">D</tspan></text>`. The main pass opens a second line, but the measurement pass treats D as part of the first line. It folds the distant x into the width used to calculate the first line's anchor compensation, moving ABC away from x=20.
- evidence: read
- severity: low
- size: function
- cause: geometric baseline change used in place of logical line count
- confidence: sure

## Preserved leading spaces fail to establish the text's position
- where: packages/svg/src/textRead/readRuns.ts:121 (readRuns)
- scenario: In `<text x="10" xml:space="preserve">  <tspan x="100">A</tspan></text>`, the leading spaces survive and should start at x=10. The reader treats the span as the first positioned glyph and sets the entire line's firstX to 100, moving the spaces as well.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/textWhitespace.ts
- size: function
- cause: preserved whitespace tested as collapsible
- confidence: sure

## A nested stretch drops dx on an ordinary space that survives
- where: packages/svg/src/textRead/nestedTspans.ts:150 (tspanStretches)
- scenario: `<text><tspan dx="0 12">A <tspan>B</tspan></tspan></text>` puts the second dx on the single surviving space after A. The synthetic stretch ends in that space, so the spacing reader discards the second dx and B loses the 12-unit offset carried from the space.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphShifts.ts
- size: design
- cause: collapse detection mistakes stretch boundaries for text boundaries
- confidence: sure

## The fallback text box undercounts lines separated by hard breaks other than LF
- where: packages/svg/src/textRead/readText.ts:200 (parseTextElement)
- scenario: Import `<text>A&#x2028;B</text>` with no stored box height. Text layout reads the Unicode line separator as a hard break but the importer estimates height for one line, affecting the text box and its transform center. The unmeasured width fallback also counts the two lines as one.
- evidence: read
- severity: medium
- size: function
- cause: LF-only dimension estimation
- confidence: sure

## Font-relative text positioning uses two sizes when the text has font-size zero
- where: packages/svg/src/textRead/glyphShifts.ts:363 (TextShifts)
- scenario: With a registered font, import `<text font-size="0" x="1em 2em"><tspan font-size="20">AB</tspan></text>`. The node's initial x is correctly read as zero using the SVG font size. The x-list folding reads the same positions using the model's substituted 20-unit font size, causing a 20-unit separation where both x entries resolve to zero.
- evidence: read
- severity: low
- fix: packages/svg/src/textRead/readRuns.ts, packages/svg/src/textRead/glyphRises.ts
- size: function
- cause: substituted layout font size reused for SVG lengths
- confidence: sure

## A fallback width ignores requested tracking
- where: packages/svg/src/textRead/readText.ts:66 (estimatedWidth)
- scenario: Import `<text x="200" text-anchor="end" letter-spacing="10">ROOM NUMBER</text>` before a font is registered. With no measurable bounds the fallback width ignores ten units per inter-glyph gap, so adding tracking leaves the estimated box and its left edge unchanged despite the fixed right anchor.
- evidence: read
- severity: medium
- size: function
- cause: estimated advances omit letter spacing
- confidence: sure

## Large glyph-positioned labels can exceed the JavaScript argument limit
- where: packages/svg/src/textRead/glyphTurns.ts:79 (turnRuns)
- scenario: Import a generated SVG that puts a long transcript in one text element with alternating per-character rotation. A few hundred thousand ordinary letters produce one run per letter, then the reader passes all runs as arguments to a single splice call and throws a RangeError. Alternating baseline positions or horizontal offsets reach the same failure through the other glyph-list readers.
- evidence: read
- severity: low
- fix: packages/svg/src/textRead/glyphRises.ts, packages/svg/src/textRead/glyphShifts.ts
- size: function
- cause: unbounded spread into function arguments
- confidence: sure

## Imported x-list warning gives the wrong direction for mixed LTR text
- where: packages/svg/src/textRead/glyphShifts.ts:270 (measureLine)
- scenario: With a loaded face and bidi engine, import `<text direction="ltr" x="10 30 50 70">AB<tspan>אב</tspan></text>`. The list is reduced to its first value because the Hebrew cells read against the paragraph. The diagnostic says the list is allowed only if every glyph reads right to left, even though this call requires every glyph to read left to right.
- evidence: read
- severity: low
- size: line
- cause: diagnostic direction hard-coded to RTL
- confidence: sure

## A tspan's initial font family does not reset the inherited face
- where: packages/svg/src/textRead/readRuns.ts:327 (readTspanRun)
- scenario: In `<text font-family="monospace">Code <tspan style="font-family: initial">Label</tspan></text>`, Label should use the initial family. The run's initial-value table omits font-family, so readProperty returns undefined, the run inherits monospace, and the nested cascade and run resolver disagree about the family.
- evidence: read
- severity: medium
- size: line
- cause: missing initial font-family override
- confidence: sure

## Files read

packages/svg/src/textRead/glyphRises.ts
packages/svg/src/textRead/glyphShifts.ts
packages/svg/src/textRead/glyphTurns.ts
packages/svg/src/textRead/nestedTspans.ts
packages/svg/src/textRead/readRuns.ts
packages/svg/src/textRead/readText.ts
packages/svg/src/textRead/runOpacityFrom.ts
packages/svg/src/textRead/textChunks.ts
packages/svg/src/textRead/textLang.ts
packages/svg/src/textRead/textWhitespace.ts

<!-- done: 10 findings, files read: 10 -->
