## Nesting changes how an accepted rotate list is tokenized
- where: packages/svg/src/textRead/nestedTspans.ts:62 (tokensOf)
- scenario: The flat reader accepts `<tspan rotate="10-20">AB</tspan>` as angles 10 and −20. Wrapping B in an otherwise unstyled nested tspan changes its angle to 10. The nested reader treats the attribute as one token, repeats it for each stretch, then reparses each stretch as [10, −20] and uses only 10.
- evidence: read
- severity: low
- fix: packages/svg/src/textRead/glyphTurns.ts
- size: function
- cause: nested rotate lists use a different tokenizer from the flat reader
- confidence: sure

## A nested tspan reuses stale whitespace state for following siblings
- where: packages/svg/src/textRead/nestedTspans.ts:140 (tspanStretches)
- scenario: `<text><tspan rotate="10 20 30 40"><tspan>A</tspan> <tspan>B</tspan><tspan>C</tspan></tspan></text>` consumes a positioning slot for the visible space after A. The recursive walk counts A and advances the list index, yet leaves the outer whitespace counter at the start of the text. The following space consumes zero slots in that counter, and B and C get 20 and 30 degrees instead of 30 and 40.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursive walk does not leave whitespace state at the end of the child
- confidence: sure

## Text positioning lists are discarded at ordinary tspan word boundaries
- where: packages/svg/src/textRead/glyphShifts.ts:29 (collapsesWithin)
- scenario: `<text dx="0 0 12">A <tspan>B</tspan></text>` keeps the internal space as one character. The check treats the end of the first text node as the end of the whole text, flags the space as folded and truncates dx to zero. B loses its 12-unit move. The same check rejects nonuniform rotate lists and truncates y and dy.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/textWhitespace.ts
- size: design
- cause: whitespace detection treats every text-node boundary as a text-element boundary
- confidence: sure

## A positioned tspan on a zero-pitch new line is measured on the previous line
- where: packages/svg/src/textRead/readRuns.ts:166 (lineOpenings)
- scenario: A span with `x="0" dy="0" data-weasel-lines="1"` after A opens a real line in readRuns, even though the baseline remains numerically unchanged. The preliminary pass marks it inline and can fold its x together with A's line. For centered text where the new span has multiple x positions, even the anchor compensation for A can be calculated using glyphs on the second line.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the positioning prepass checks baseline inequality instead of the line break count
- confidence: sure

## An empty language on a tspan fails to clear inherited casing rules
- where: packages/svg/src/textRead/readRuns.ts:355 (readTspanRun)
- scenario: `<text xml:lang="tr" style="text-transform:uppercase">i<tspan xml:lang="">i</tspan></text>` gives the second i the root's Turkish casing and produces dotted capital İ for both. The empty language is an explicit reset, so the second glyph should use default casing and become I.
- evidence: read
- severity: low
- fix:
- size: line
- cause: an explicit empty language is filtered out as if no language were set
- confidence: sure

## Hard breaks other than LF are omitted from imported text height
- where: packages/svg/src/textRead/readText.ts:200 (parseTextElement)
- scenario: A preserved external SVG label containing a literal Unicode line separator, or tspans carrying a preserved break of that kind, lays out two lines but gets the height of one line when data-weasel-height is absent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: height estimation counts LF rather than the text layout's hard-break set
- confidence: sure

## Absolute x chunks are anchored using kerning from the next chunk
- where: packages/svg/src/textRead/textChunks.ts:10 (advancesOf)
- scenario: With a loaded face that kerns AV, `<text text-anchor="middle" x="40 100">AV</text>` should center each character's own advance over its x. The code uses the distance between adjacent pens as A's advance, which includes the AV kerning even though V starts a separate chunk. A therefore lands off center by half the cross-chunk kerning.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphShifts.ts
- size: function
- cause: inter-glyph pen distance is reused as the final glyph's independent advance
- confidence: sure

## A zero-size text resolves its own em offsets using a descendant's font size
- where: packages/svg/src/textRead/readRuns.ts:59 (readRuns)
- scenario: `<text font-size="0" dx="1em"><tspan font-size="20">A</tspan></text>` should leave A at the unshifted x because the parent's 1em is zero. The reader borrows the child's 20-unit font size for the model and also uses it to resolve the parent's dx, shifting A by 20 units.
- evidence: read
- severity: medium
- fix: packages/svg/src/textRead/glyphShifts.ts
- size: function
- cause: model font size is used where the SVG element's computed font size is required
- confidence: sure

## A horizontal move at a bidi run boundary can move letters before the target
- where: packages/svg/src/textRead/glyphShifts.ts:184 (placeRun)
- scenario: In an LTR label such as `<text>A<tspan>אב</tspan><tspan dx="12">C</tspan></text>`, with bidi layout active, C's move should leave the Hebrew letters in place. The check inspects C alone, then puts extra advance on ב, the last logical glyph of the previous span. That glyph sits to the left of א in visual order, so its extra advance also moves א.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: bidi guard checks the target run alone before editing the previous run
- confidence: sure

## A tspan font-family reset becomes a font family literally named initial
- where: packages/svg/src/textRead/readRuns.ts:327 (readTspanRun)
- scenario: `<text font-family="monospace">A<tspan style="font-family:initial">B</tspan></text>` should resolve B with the SVG initial font family. The run reads the CSS-wide keyword as a literal face name. This bypasses the computed reset and can leave B unmeasurable by the requested face.
- evidence: read
- severity: low
- fix:
- size: function
- cause: font-family accepts arbitrary strings before CSS-wide keywords are resolved
- confidence: sure

## A hidden subtree supplies the baseline scale for visible text
- where: packages/svg/src/textRead/readText.ts:75 (firstRunSize)
- scenario: `<text y="120" font-size="0"><tspan display="none"><tspan font-size="100">X</tspan></tspan><tspan font-size="20">A</tspan></text>` picks 100 as the model font size. The scan skips the hidden outer span but still evaluates its descendants, so the box height and baseline-to-top conversion use 100 even though the only visible sized run is 20. Removing the hidden subtree changes the geometry of the visible label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the descendant scan tests each element without pruning excluded subtrees
- confidence: sure

## Tspan opacity is applied per glyph paint instead of to the composited span
- where: packages/svg/src/textRead/readRuns.ts:217 (ChainStyle.run)
- scenario: Set opacity to 0.5 on a tspan containing opaque overlapping letters, for example two identical glyphs at the same x. SVG applies the opacity after the glyphs have been painted together, so the overlap has 0.5 alpha. The imported model fades each glyph's paint, so the same overlap can reach 0.75 alpha. An overlapping fill and stroke on a single glyph also exposes the difference.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: element-level opacity is flattened into individual paint opacities
- confidence: likely

## Large positioning lists can throw during run expansion
- where: packages/svg/src/textRead/glyphShifts.ts:200 (placeRun)
- scenario: Import an SVG with a single machine-generated text run of 200,000 characters and a matching dx list alternating between 0 and 1. The reader creates approximately one styled run per character, then spreads them into a single push call. This exceeds the argument limit in engines such as V8 and aborts the import. Alternating y offsets or rotations can hit equivalent splice calls.
- evidence: read
- severity: low
- fix: packages/svg/src/textRead/glyphRises.ts, packages/svg/src/textRead/glyphTurns.ts
- size: function
- cause: an input-sized run array is passed as variadic arguments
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
