## A preceding RTL span can absorb the wrong end of a horizontal shift
- where: packages/svg/src/textRead/glyphShifts.ts:184 (placeRun)
- scenario: In an LTR line containing an RTL Hebrew span followed by <tspan dx="12">B</tspan>, the direction check sees only B and the importer adds spacing to the logical last Hebrew glyph. That glyph is at the visual left of the Hebrew span, so the shift can change spacing inside that span instead of inserting the requested gap after it.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphShifts.ts
- size: function
- cause: bidi validation sees the receiving run only
- confidence: likely

## Nested tspans discard a line marker when their first glyph is in a child
- where: packages/svg/src/textRead/nestedTspans.ts:140 (tspanStretches)
- scenario: Import <text>A<tspan x="0" dy="20" data-weasel-lines="2"><tspan>B</tspan></tspan></text>. The inner view receives x and dy from the parent but only reads its own line-count attribute. The importer returns A\nB instead of A\n\nB.
- evidence: read
- severity: low
- fix: packages/svg/src/textRead/nestedTspans.ts
- size: function
- cause: line metadata is not carried along with inherited positions
- confidence: sure

## An empty tspan language cannot reset its inherited locale
- where: packages/svg/src/textRead/readRuns.ts:354 (readTspanRun)
- scenario: Import <text xml:lang="tr" style="text-transform:uppercase">i<tspan xml:lang="">i</tspan></text>. The tspan's empty language is discarded and the text resolver applies Turkish casing to both letters. The second letter should use the unknown-language default and display as I.
- evidence: read
- severity: medium
- fix: packages/svg/src/text/serializeText.ts
- size: line
- cause: truthiness test drops the explicit unknown language
- confidence: sure

## A lone nested superscript uses the text's font size for its rise
- where: packages/svg/src/textRead/readRuns.ts:212 (ChainStyle.run)
- scenario: In <text font-size="20"><tspan font-size="40">A<tspan baseline-shift="super">B</tspan></tspan></text>, the only shift bypasses ChainStyle.rise. The model then uses its 20-unit base size for the superscript preset, and the inherited explicit 40-unit run size bypasses the preset's size. The same superscript combined with another shift goes through ChainStyle.rise and takes its rise from the 40-unit parent.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/readRuns.ts
- size: function
- cause: script presets are resolved against the parent only when shifts are summed
- confidence: sure

## The positioning prepass mistakes zero-pitch breaks for same-line text
- where: packages/svg/src/textRead/readRuns.ts:166 (lineOpenings)
- scenario: With a loaded face, import <text x="0" xml:space="preserve">A<tspan x="100" dy="0" data-weasel-lines="1">B</tspan></text>. The real pass opens a new line, but the prepass sees no baseline change and folds x=100 as a same-line offset. That offset reaches B as a leading dx on its new line and produces a warning. The line count is already available to both passes.
- evidence: read
- severity: low
- fix: packages/svg/src/textRead/readRuns.ts
- size: function
- cause: baseline delta substitutes for the line tracker's return value
- confidence: sure

## Glyph lists are discarded at retained word boundaries
- where: packages/svg/src/textRead/glyphShifts.ts:32 (collapsesWithin)
- scenario: In <text rotate="0 0 30 30 30">Hi <tspan>all</tspan></text>, the word-separating space after Hi is retained by collapseRunWhitespace. The list reader classifies it as collapsible because it ends its own text node and drops the entire rotate list with a warning. The same characters in a single text node retain the list.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/textWhitespace.ts, packages/svg/src/textRead/glyphTurns.ts, packages/svg/src/textRead/glyphRises.ts
- size: design
- cause: whitespace detection treats each DOM text node as a complete text element
- confidence: sure

## Combining sequences can swallow a nonzero horizontal glyph shift
- where: packages/svg/src/textRead/glyphShifts.ts:196 (placeRun)
- scenario: Import <text dx="0 8 0">e&#x301;B</text>. The code represents the shift before the combining acute as extra letter spacing on e. Text layout applies that spacing only at the last code point of the joined grapheme, so e's extra spacing is ignored. The movement should still reach the mark and the following B.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphShifts.ts, packages/text/src/layout/layoutEntries.ts
- size: design
- cause: positioning counts code points while tracking only advances at grapheme boundaries
- confidence: sure

## An independently anchored glyph takes kerning from the next chunk
- where: packages/svg/src/textRead/textChunks.ts:10 (advancesOf)
- scenario: With a face that kerns A and V, import <text x="50 100" text-anchor="end">AV</text>. The measured pen distance from A to V includes pair kerning. That distance is used as the full advance of the first chunk, so A's right anchor is offset by the kerning amount even though V starts a separate chunk.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphShifts.ts
- size: function
- cause: chunk-end advance includes inter-chunk kerning
- confidence: sure

## A zero-size text resolves its em positioning against a visible child's size
- where: packages/svg/src/textRead/readRuns.ts:59 (readRuns)
- scenario: Import <text font-size="0" dx="1em"><tspan font-size="20">A</tspan></text>. The horizontal list is read using the substituted 20-unit model size, moving A by 20. The dx belongs to the zero-size text, so its computed length is zero. The same substitution affects parent dy lists.
- evidence: read
- severity: low
- fix: packages/svg/src/textRead/glyphShifts.ts, packages/svg/src/textRead/glyphRises.ts
- size: function
- cause: model size is reused as the SVG computed font size
- confidence: sure

## External text height and width fallback miss supported hard breaks
- where: packages/svg/src/textRead/readText.ts:60 (estimatedWidth), packages/svg/src/textRead/readText.ts:200 (parseTextElement)
- scenario: Import an external text containing A&#x2028;BC. The text layout and SVG writer recognize U+2028 as a hard break, but the reader's height estimate counts one line and its no-font width estimate counts the separator and both lines as a single line.
- evidence: read
- severity: low
- fix: packages/svg/src/textRead/readText.ts
- size: function
- cause: geometry fallbacks recognize only LF
- confidence: sure

## A shift after a tab changes the tab grid
- where: packages/svg/src/textRead/glyphShifts.ts:140 (spread)
- scenario: In preserved text containing A, a tab, and B with dx="0 0 5", the importer adds 5 to the tab run's letterSpacing to move B. Layout uses that letterSpacing to set the spacing of the tab grid. With tab-size 4 the grid interval increases by 20, so B can move by 20 or jump to a different stop instead of moving by 5.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutEntries.ts, packages/text/src/layout/layoutLines.ts
- size: design
- cause: a pen offset is encoded as part of the tab interval
- confidence: sure

## The private tab size reaches final layout after position lists are measured
- where: packages/svg/src/textRead/readText.ts:173 (parseTextElement)
- scenario: Import preserved text with a loaded face, a non-default data-weasel-tab-size, and a middle-anchored x list placing two chunks, one containing a tab. readRuns measures the chunk at the default tab size. The final width and layout use the private tab size, so the chunk is no longer centered at the given x.
- evidence: read
- severity: low
- fix: packages/svg/src/textRead/readText.ts
- size: line
- cause: layout option is installed after the first layout call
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
