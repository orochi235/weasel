## RTL tabbed lines wrap against a different width than they paint
- where: packages/text/src/markdownLines.ts:62 (createLineSetter)
- scenario: With an RTL bidi engine, lay out Hebrew runs of measured widths 20 and 60 separated by a tab with stop interval 80. The wrapper measures logical order as 20 + 60 tab advance + 60 = 140. The visual setter starts with the 60-wide run and would use 60 + 20 tab advance + 20 = 100. A max width between those totals can wrap a line that fits as painted. Swapping the run widths can let an overflowing line through.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownLines.ts, packages/text/src/markdownText.ts
- size: design
- cause: logical-order tab measurement and visual-order tab placement
- confidence: sure

## Tracked Hebrew paints backwards on an RTL context without native letter spacing or a bidi engine
- where: packages/text/src/markdownRenderer.ts:55 (paintTracked)
- scenario: Paint a single Hebrew run אב with nonzero tracking on a context with direction rtl and no letterSpacing support, without registering a bidi engine. Layout leaves run.direction undefined, so the fallback draws א at the left pen and ב to its right. The same context renders the untracked whole string with ב on the left.
- evidence: read
- severity: medium
- fix: packages/text/src/markdownRenderer.ts
- size: function
- cause: tracking fallback ignores the context direction
- confidence: sure

## Rotating Arabic text changes joined letters into isolated forms
- where: packages/text/src/markdownRenderer.ts:60 (paintTracked)
- scenario: Render a rotated Arabic run containing بب. The canvas measures the pair together, but rotation submits each ب on its own to fillText or strokeText. Each call shapes an isolated form, so the joined shapes used in layout are lost. The glyphs need their joining context during shaping even when their placement rotates them individually.
- evidence: read
- severity: low
- fix: packages/text/src/markdownRenderer.ts
- size: design
- cause: per-grapheme canvas draws discard joining context
- confidence: sure

## An unbroken soft hyphen can make geometry conversion fail for an otherwise invisible run
- where: packages/text/src/glyphOutlines.ts:85 (canInk)
- scenario: Give textToPath rich text with outline-backed letters and a soft hyphen in its own run using an atlas-only font. Leave enough width that the line never breaks at the hyphen. The layout leaves its glyph slot empty, but the preflight treats U+00AD as ink and throws for the atlas-only face. The surrounding letters have complete geometry and the invisible slot needs no outline. A break that actually draws the hyphen still needs its geometry checked.
- evidence: read
- severity: low
- fix: packages/text/src/glyphOutlines.ts, packages/text/src/textToPath.ts
- size: design
- cause: outline preflight classifies conditional ink before wrapping
- confidence: sure

## Files read

packages/text/src/bakeTextFit.ts
packages/text/src/fitBoxToText.ts
packages/text/src/glyphOutlines.ts
packages/text/src/glyphTurn.ts
packages/text/src/hitTest.ts
packages/text/src/index.ts
packages/text/src/isTextData.ts
packages/text/src/joiningRuns.ts
packages/text/src/joiningTypes.gen.ts
packages/text/src/line-break.entry.ts
packages/text/src/markdownLines.ts
packages/text/src/markdownRenderer.ts
packages/text/src/markdownSequence.ts

<!-- done: 4 findings, files read: 13 -->
