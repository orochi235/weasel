## Whitespace that survives SVG collapse can disable positioning lists
- where: packages/svg/src/textRead/glyphShifts.ts:28 (collapsesWithin)
- scenario: Import `<text rotate="0 0 45">A <tspan>B</tspan></text>`. The space after A survives, so B should rotate 45 degrees. Testing the text node "A " in isolation classifies its trailing space as dropped, and turnsOf drops the entire list. The same false positive truncates x, dx, y and dy lists.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/textWhitespace.ts, packages/svg/src/textRead/glyphTurns.ts, packages/svg/src/textRead/glyphRises.ts
- size: function
- cause: whitespace tested without neighboring runs
- confidence: sure

## Nested rotation values are sliced against a different character stream than placement
- where: packages/svg/src/textRead/nestedTspans.ts:150 (tspanStretches)
- scenario: Import `<text><tspan rotate="0 45"> AB<tspan>C</tspan></tspan></text>`. The nested walker has already indexed the list against kept characters, so its first stretch gets the angles for A and B. It forwards those angles with the raw leading space still present. turnsOf rejects the stretch's angles, so B stays upright while C turns 45 degrees. B and C should both turn.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readRuns.ts, packages/svg/src/textRead/glyphTurns.ts, packages/svg/src/textRead/textWhitespace.ts
- size: function
- cause: slicing uses kept characters and placement uses raw characters
- confidence: sure

## The x measurement pass treats an explicit zero-pitch line break as continuous text
- where: packages/svg/src/textRead/readRuns.ts:166 (lineOpenings)
- scenario: With a loaded face, import `<text x="20" text-anchor="middle">A<tspan x="20" dy="0" data-weasel-lines="1">B</tspan></text>`. startsLine returns one and the real read loop inserts a break. The measurement pass sees an unchanged baseline, measures A and B as one line, and includes B in the horizontal compensation applied to A.
- evidence: read
- severity: low
- size: line
- cause: baseline equality used instead of line count
- confidence: sure

## An empty language on a tspan leaves the enclosing language active
- where: packages/svg/src/textRead/readRuns.ts:354 (readTspanRun)
- scenario: Import `<text xml:lang="tr" style="text-transform:uppercase">i<tspan xml:lang="">i</tspan></text>`. The outer letter should capitalize to İ and the inner letter to I. The empty language is discarded, then resolveRuns uses the Turkish node language for both.
- evidence: read
- severity: medium
- size: line
- cause: truthiness test discards explicit language reset
- confidence: sure

## A zero-size text uses the replacement box font to resolve its own em positioning
- where: packages/svg/src/textRead/readRuns.ts:59 (readRuns)
- scenario: Import `<text font-size="0" x="0" dx="1em" dy="1em"><tspan font-size="24">A</tspan></text>`. Both relative moves are zero in SVG. The reader promotes the box font to 24, passes it to TextMoves and TextShifts, and moves the visible A 24 units in both axes.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphShifts.ts
- size: function
- cause: computed font size conflated with box font size
- confidence: sure

## A tspan with an invalid baseline shift drops the text's valid shift
- where: packages/svg/src/textRead/readRuns.ts:37 (declaresShift)
- scenario: Import `<text baseline-shift="4px">A<tspan baseline-shift="bogus">B</tspan>C</text>`. The property parser rejects the inner value, but declaresShift already counts it as an override. B imports at its unshifted baseline while A and C rise by four units.
- evidence: read
- severity: low
- size: function
- cause: declaration presence used instead of successful parsing
- confidence: sure

## An outer tspan's explicit line count disappears when its first glyph is in an inner span
- where: packages/svg/src/textRead/nestedTspans.ts:141 (tspanStretches)
- scenario: Import weasel-marked text whose first line is A and whose next line is `<tspan x="0" dy="40" data-weasel-lines="2"><tspan>B</tspan></tspan>`. Nested list inheritance delivers x and dy to the B view but leaves the outer line-count attribute behind. The reader emits one break with 40 units of pitch instead of two with 20 units each.
- evidence: read
- severity: low
- size: function
- cause: line markers attached only to direct text stretches
- confidence: sure

## Preserved spaces fail to establish the first line before a positioned tspan
- where: packages/svg/src/textRead/readRuns.ts:121 (readRuns)
- scenario: Import `<text xml:space="preserve" y="20">   <tspan x="0" dy="30">A</tspan></text>`. The spaces occupy the first line and A starts the second at baseline 50. The loop counts the preserved spaces as no preceding text, so the tracker records no pitch and treats A's baseline as the first. The reader still inserts a break, so A is drawn a default line below its intended baseline.
- evidence: read
- severity: medium
- fix: packages/svg/src/text/tspanLines.ts, packages/svg/src/textRead/textWhitespace.ts
- size: function
- cause: preserved spaces excluded from line occupancy
- confidence: sure

## Horizontal compensation for the first line displaces later lines
- where: packages/svg/src/textRead/glyphShifts.ts:332 (foldTextPositions)
- scenario: With a loaded face, import `<text x="100 130" y="20" text-anchor="middle">AB<tspan x="100" dy="30">Second line</tspan></text>`. The first line needs horizontal compensation so A and B center at their separate x values. The second line has a single chunk centered at the original x of 100. The fold returns the first line's compensation as one global lead, moving the second line's center by the same amount.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readRuns.ts, packages/svg/src/textRead/readText.ts
- size: design
- cause: first-line compensation applied to shared box anchor
- confidence: sure

## Unicode hard breaks leave the imported text box too short
- where: packages/svg/src/textRead/readText.ts:200 (parseTextElement)
- scenario: Import `<text>A&#x2028;B</text>` without a private height attribute. Layout draws two lines because U+2028 is a hard break. The height estimator counts only LF and reserves one line. The fallback width helper also treats the two lines and the separator as a single line when no face is available.
- evidence: read
- severity: medium
- size: function
- cause: box estimates use a narrower newline definition than layout
- confidence: sure

## A flattened hidden link paints its text under a visible text element
- where: packages/svg/src/textRead/readRuns.ts:31 (hiddenFlat)
- scenario: Import `<text>A<a visibility="hidden" href="#target">B</a>C</text>`. B should take up space and paint nothing. The link is flattened into a run, but hiddenFlat returns false immediately because the enclosing text is visible, without checking the visibility of the link itself.
- evidence: read
- severity: medium
- size: function
- cause: only the ancestor's hidden state triggers the flat visibility check
- confidence: sure

## A horizontal glyph shift after a preserved tab never reaches the glyph
- where: packages/svg/src/textRead/glyphShifts.ts:200 (placeRun)
- scenario: Import `<text xml:space="preserve" dx="0 0 20">A&#9;B</text>`. The reader encodes B's 20-unit move as tracking on the tab before it. layoutEntries gives tabs zero tracking, so B remains at the unshifted tab stop.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutEntries.ts
- size: design
- cause: positioning encoded in a field the tab layout ignores
- confidence: sure

## Width estimation without a loaded face ignores explicit tracking and dx
- where: packages/svg/src/textRead/readText.ts:66 (estimatedWidth)
- scenario: Import a centered label `<text x="100" text-anchor="middle" letter-spacing="10">ABCD</text>` before its font is registered. Its saved box width is identical to the untracked label's box width, even though the spacing is already known. The saved x is then calculated from that undersized width. A dx list represented by run tracking is lost from the estimate in the same way.
- evidence: read
- severity: medium
- size: function
- cause: width fallback includes estimated glyph advances only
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

<!-- done: 13 findings, files read: 10 -->
