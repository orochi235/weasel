## An empty language declaration on a tspan cannot clear its inherited language
- where: packages/svg/src/textRead/readRuns.ts:354 (readTspanRun)
- scenario: Import `<text xml:lang="tr" style="text-transform:uppercase">i<tspan xml:lang="">i</tspan></text>`. The empty declaration means unknown language, but the tspan supplies no run override and its i still takes the Turkish casing rules.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readRuns.ts
- size: line
- cause: absent and explicitly empty language are treated alike
- confidence: sure

## An invalid tspan baseline-shift removes the text's valid shift
- where: packages/svg/src/textRead/readRuns.ts:95 (readRuns)
- scenario: Import `<text baseline-shift="super">A<tspan baseline-shift="bogus">B</tspan></text>`. The property reader rejects bogus, but declaresShift still marks B as overriding the enclosing shift. B falls to the ordinary baseline and loses the script size.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readRuns.ts
- size: function
- cause: declaration presence substitutes for a parsed override
- confidence: sure

## A nested superscript in smaller text rises by the root font size
- where: packages/svg/src/textRead/readRuns.ts:212 (ChainStyle.run)
- scenario: In `<text font-size="40">A<tspan font-size="20">B<tspan baseline-shift="super">C</tspan></tspan></text>`, C has one shifting tspan so the importer skips ChainStyle.rise. The text resolver then applies the script's rise to 40px. Its rise should be based on the 20px baseline it is raised from.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readRuns.ts
- size: function
- cause: local script rise converted only when summing multiple shifts
- confidence: sure

## A first tspan can override the text's x even after a preserved space has taken that position
- where: packages/svg/src/textRead/readRuns.ts:129 (readRuns)
- scenario: Import `<text x="10" xml:space="preserve"> <tspan x="50">A</tspan></text>` with a loaded face. The horizontal fold includes the space and places A at 50, so that path works. Without a measured face, the fold fails and the firstX fallback treats the preserved space as absent, moving the text start to 50 and leaving A an advance past its explicit position when rendered.
- evidence: read
- severity: low
- fix: packages/svg/src/textRead/readRuns.ts
- size: function
- cause: first-position fallback uses a predicate that excludes preserved spaces
- confidence: sure

## SVG text height counts only LF even though the importer restores other hard breaks
- where: packages/svg/src/textRead/readText.ts:200 (parseTextElement)
- scenario: Import external preserved text `<text xml:space="preserve">A&#13;B</text>` without a stored height. The CR survives whitespace handling and the text layout and SVG hard-break helpers treat it as a new line, but the importer estimates a one-line box. With no face loaded, the width estimate also treats both letters and the CR as one line.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readText.ts
- size: function
- cause: LF-only counting and splitting
- confidence: sure

## Glyph position measurement ignores the saved tab size
- where: packages/svg/src/textRead/readText.ts:192 (parseTextElement)
- scenario: Import preserved text with a loaded face, `tab-size="8"`, `data-weasel-tab-size="2"`, text `A&#9;B`, and an x list that explicitly places B. readRuns converts B's x into a relative correction using eight-space tab stops, then the imported layout draws with two-space stops. B no longer lands on the requested x.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readText.ts
- size: line
- cause: tab-size override applied after measuring runs
- confidence: sure

## An x list can disappear because a later tspan starts with whitespace
- where: packages/svg/src/textRead/glyphShifts.ts:376 (TextShifts.constructor)
- scenario: With a loaded face, import `<text x="10 30"><tspan>AB</tspan><tspan> C</tspan></text>`. The list names A and B, neither of which is affected by whitespace folding. The later span's space trips the whole-element collapse check, and B loses its x of 30.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphShifts.ts, packages/svg/src/textRead/textWhitespace.ts
- size: design
- cause: whole-element whitespace gate ignores the list's addressed characters
- confidence: sure

## Absolute x jumps use the next chunk's kerning to anchor the preceding chunk
- where: packages/svg/src/textRead/textChunks.ts:10 (advancesOf)
- scenario: With a loaded font that kerns AV, import `<text x="20 60" text-anchor="middle">AV</text>`. The first chunk has only A, but its advance is calculated from the natural pen distance from A to V, which includes AV pair kerning. A is centered using that kerned width even though V starts an independent chunk.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphShifts.ts
- size: function
- cause: chunk-ending advance is measured across an absolute placement boundary
- confidence: sure

## A horizontal shift whose previous glyph is in a bidi run can attach to the wrong visual edge
- where: packages/svg/src/textRead/glyphShifts.ts:196 (placeRun)
- scenario: In an LTR paragraph with a bidi engine, import `<text>אב<tspan dx="20">C</tspan></text>`. The direction check examines only C. The code puts the extra advance on logical ב, which is visually the left glyph of the Hebrew segment. The spacing can change the Hebrew segment's internal placement instead of adding a gap between the visually laid-out Hebrew segment and C, and the unsupported composition receives no warning.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphShifts.ts
- size: design
- cause: bidi guard ignores the run that receives the spacing
- confidence: likely

## A nested shift list can be blocked by whitespace already accounted for in its slice
- where: packages/svg/src/textRead/nestedTspans.ts:150 (tspanStretches)
- scenario: In `<text><tspan dy="0 10 0"><tspan>A</tspan>  BC</tspan></text>`, nested flattening counts the two spaces before BC as one character when taking the second slice. It still hands the raw two-space string to the positioning code, so the kept-character list is interpreted over different characters. For example, changing the dy list to `0 0 10` places the 10 on B in SVG, but movesOf sees collapsible text in the synthetic stretch and drops that move.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphRises.ts, packages/svg/src/textRead/readRuns.ts
- size: design
- cause: kept-character list slices applied to raw-character stretches
- confidence: sure

## Wrapping a glyph in an unstyled tspan changes how the text's own x and y lists are imported
- where: packages/svg/src/textRead/readRuns.ts:113 (readRuns)
- scenario: Compare `<text x="0 20" y="20 30">AB</text>` to the same element with B wrapped in a bare tspan. SVG positions the same two characters at the same coordinates. The bare-run path gives B a baseline shift and retains its per-glyph x with a loaded face. The tspan path sees the same inherited x and y as a new line, inserts a newline and starts B at the box edge.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readRuns.ts, packages/svg/src/text/tspanLines.ts
- size: design
- cause: inherited absolute positioning triggers line detection only at a tspan boundary
- confidence: sure

## Zero-pitch line breaks are omitted from the horizontal measurement's line boundaries
- where: packages/svg/src/textRead/readRuns.ts:166 (lineOpenings)
- scenario: With a loaded proportional face, import `<text x="20 20" y="30" text-anchor="middle">I<tspan x="20" dy="0" data-weasel-lines="1">W</tspan></text>`. startsLine returns a break, but the prepass sees the same baseline and measures I and W as one line. The first line's anchor correction then depends on W's width even though I and W are on separate lines, moving the text's anchor.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readRuns.ts
- size: function
- cause: line opening inferred from baseline change instead of break count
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

<!-- done: 12 findings, files read: 10 -->
