## Backtracking cluster slots can paint the same decoration twice
- where: packages/text/src/textClusters.ts:140 (clustersOf)
- scenario: Use three glyphs with advances of 10, 2, and 12 and letter spacing of −5, with kerning disabled and an underline across all three. The slots run 0→5, 5→2, and 2→9. The middle slot is skipped, but the underline from x=2 to x=5 is returned on both the first and last slots. A caller drawing translucent rules darkens that range even on a straight baseline. The original line has one continuous underline.
- evidence: read
- severity: low
- size: design
- cause: independent interval clipping assumes the slots do not backtrack
- confidence: sure

## An attached right-to-left mark reverses an English word in an RTL label
- where: packages/text/src/visualGraphemes.ts:37 (visualGraphemes)
- scenario: CurvedLabel passes `joiningRuns(['A', 'B', '\u200f'])` for the RTL label `AB\u200f`. That produces `['A', 'B\u200f']`. The bidi levels are 2, 2, 1, so the engine's left-to-right order is mark, A, B. The mark claims B's group before A is seen, giving a label that displays BA when read left to right. The visible letters should display as AB, with the mark still available to the bidi analysis.
- evidence: read
- severity: low
- size: function
- cause: bidi controls are filtered at group granularity after choosing the visual position
- confidence: sure

## First conversion can silently omit an uncached fallback glyph
- where: packages/text/src/textToPath.ts:146 (walkOutlines)
- scenario: Convert text using an outline-backed atlas that lacks an em dash. Allow canvas escalation, use a system font that can rasterize the dash, and convert before its first asynchronous bake completes. The fallback record has page −1. The shared placement helper finds no outline and uses hasGlyphQuad as its error gate, so the first conversion returns a partial path. After the bake, the same conversion throws no-outlines for that glyph. The missing geometry should be signaled from the first call.
- evidence: read
- severity: medium
- fix: packages/text/src/glyphOutlines.ts
- size: function
- cause: fallback outline failure depends on texture readiness
- confidence: sure

## Painted outline export applies the glyph stroke to underline rectangles
- where: packages/text/src/textToPath.ts:150 (walkOutlines)
- scenario: Convert a text node with black fill, a wide red stroke, and underline enabled using textToPathsByPaint, as the SVG outline exporter does. The underline rectangle joins the glyphs in the black-fill/red-stroke path, so it acquires a red border. paintRuns emits the same rule as a fill-only rectangle. A stroke-only underlined run can likewise export a visible rule that the renderer omits.
- evidence: read
- severity: medium
- size: function
- cause: shared outline walk assigns glyph paint to decoration geometry
- confidence: sure

## An empty styled run can prevent otherwise valid text from outlining
- where: packages/text/src/textToPath.ts:102 (outlineLayoutInput)
- scenario: Convert runs containing a visible word in a loaded face and an empty run in a family with no registered outlines under fallback policy none. The empty run survives resolveRuns and is checked by assertOutlinable, which throws no-outlines before layout. That run contributes no cells, so it has no outline requirement. The same empty run alone also throws instead of yielding the documented empty path.
- evidence: read
- severity: low
- size: line
- cause: face preflight includes runs with no text
- confidence: sure

## Cluster extraction does quadratic work on long lines with many distinct paints
- where: packages/text/src/textClusters.ts:131 (clustersOf)
- scenario: Convert an unwrapped import with 20,000 one-character runs in distinct colors. Every cluster allocates 20,000 empty arrays and iterates those buckets to emit its usual single path, making 400 million temporary arrays and blocking the synchronous caller. Only paints used by that cluster need buckets.
- evidence: read
- severity: medium
- size: function
- cause: dense per-cluster allocation over all paints in the node
- confidence: sure

## Cluster extraction rescans every decoration rule for every slot
- where: packages/text/src/textClusters.ts:140 (clustersOf)
- scenario: Extract a long unwrapped line whose single-character runs alternate underlined and plain. With 30,000 characters and 15,000 underline stretches, clipping makes 450 million rule checks on the caller's thread, although a typical slot intersects at most one rule.
- evidence: read
- severity: low
- size: function
- cause: whole-line rule scan inside the slot loop
- confidence: sure

## Text stroke documentation gives the wrong below-threshold behavior
- where: packages/text/src/textStyle.ts:205 (TextPaint.stroke)
- scenario: Set a visible stroke on small text with outlines available and an enabled outline tier. The documentation says a glyph below textOutlineMinScreenSize renders unstroked, but glyphOutlineD explicitly lets an inking stroke bypass that size gate and draws the outline stroke at this size.
- evidence: read
- severity: low
- size: line
- cause: stroke documentation predates the outline size-gate bypass
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 8 findings, files read: 7 -->
