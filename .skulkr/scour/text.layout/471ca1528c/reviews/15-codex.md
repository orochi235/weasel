## The first soft-hyphen opportunity bypasses the hyphen fit check
- where: packages/text/src/layout/lineBreak/wrapLines.ts:156 (wrapAt)
- scenario: Wrap `ab\u00adcd` at a width where `ab` fits, `ab-` overflows, and `abcd` overflows. The first opportunity sets fitEnd without calling hyphenOf because i equals start. The next word overflows and the algorithm emits a line with a discretionary hyphen that failed the documented fit condition.
- evidence: read
- severity: medium
- size: function
- cause: first-word bypass includes discretionary hyphen width
- confidence: sure

## A hard break styled with an unavailable face disappears
- where: packages/text/src/layout/layoutEntries.ts:147 (measureInto)
- scenario: Lay out runs for `one`, a separately styled newline, and `two`. If the newline's font is still loading and the resolver has no metrics or fallback for it, measureInto skips the run. The surrounding ready runs form one line instead of two and bidi also sees one paragraph. A hard break is structural and needs no glyph from the missing face.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutEntries.ts, packages/text/src/layout/layoutLines.ts
- size: design
- cause: mandatory breaks filtered with unmeasurable glyphs
- confidence: sure

## An outline-shaped run drops pair kerning at its opening boundary
- where: packages/text/src/layout/layoutEntries.ts:231 (measureInto)
- scenario: Give `A` and `V` different fills in the same outline face with AV kerning, with shaping enabled. They shape separately and measureInto computes the cross-run pair from the preceding A. The shaped V branch discards that value, although shaping cannot supply kerning from the separately shaped run. The differently colored pair takes more space than the same pair before that style split.
- evidence: read
- severity: medium
- size: function
- cause: shaped slot ignores measured boundary kerning
- confidence: sure

## SVG ink masking can split a color emoji into fragments
- where: packages/text/src/layout/inkCells.ts:42 (inkedUnits)
- scenario: Mask a color-rendered keycap `1️⃣` to its closing cell, the cell drawing the whole glyph. Canvas draws the complete keycap. The SVG command exporter calls inkedUnits, which marks only the closing UTF-16 unit and splits the digit and variation selector into an unpainted run. The visible span then holds the keycap combining character without the painted sequence that produced the canvas glyph. All units covered by the drawing cell need its visibility.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/inkCells.ts, packages/svg/src/export/commandLeaves.ts
- size: design
- cause: mask translation uses scalar offsets without cluster ownership
- confidence: sure

## A nested paint call can discard outer groups and replace the outer glyph
- where: packages/text/src/layout/paintRuns.ts:247 (paintRunsInto)
- scenario: An application registers a custom outline parser whose glyphD callback paints a reference label on its first request for a glyph. When an outer paint reaches that glyph, glyphOutlineD calls the parser synchronously. The nested paint clears the outer groups via openGroups and overwrites its shared glyph cursor and quad scratch. The outer paint then continues with missing earlier glyphs and can place the returned outline with the nested label's glyph fields.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/paintRuns.ts, packages/text/src/layout/paintGroups.ts, packages/text/src/layout/placedBoxes.ts
- size: design
- cause: live painting scratch is shared across synchronous callbacks
- confidence: sure

## The layout-and-paint helper silently ignores ink masks
- where: packages/text/src/layout/testing/layoutAndPaint.ts:13 (layoutAndPaint)
- scenario: A test passes `inkCells: []` to layoutAndPaint expecting the layout to survive with no painted glyphs. The option type accepts the mask, but the helper passes it to layoutRuns and forwards only outlineMinSize to paintRuns. It returns the full painting.
- evidence: read
- severity: low
- size: line
- cause: paint option passed to the layout stage
- confidence: sure

## Shrinking outlined text leaves its per-vertex widths at full size
- where: packages/text/src/layout/textFit.ts:62 (scaledStroke)
- scenario: A text pose using shrink fit and a glyph stroke with width 4 and vertexWidths containing 8 fits at scale 0.5. The default width becomes 2 while the explicit anchor still draws at width 8. The run's stroke should scale the anchor to 4 along with its other width values.
- evidence: read
- severity: medium
- size: function
- cause: stroke scaling omits per-vertex width overrides
- confidence: sure

## Reusing an options object can cache a fit under the wrong wrap width
- where: packages/text/src/layout/textFit.ts:149 (shrinkScale)
- scenario: Use the same mutable layout options object for a fitted label and for a reference label laid out by that label's shaper, the same nested usage covered by layoutCache.nested.test.ts. For an outer result that returns after its first measurement, the outer measurement reads the initial wrap width, but the fit entry copies opts after the nested call changed it. A subsequent fit at the nested width can reuse the result computed at the original width. When the search needs more than one measurement, it can also switch widths partway through.
- evidence: read
- severity: medium
- size: function
- cause: fit search and cache publication share mutable caller options
- confidence: sure

## Shrink fitting skips larger scales that fit when wrapping regroups tall runs
- where: packages/text/src/layout/textFit.ts:120 (search)
- scenario: Use four words with respective widths 6, 4, 5 and 5, one-unit spaces, and line heights 1, 10, 10 and 1. Fit to width 9.45 and height 12. At scale 1 all four words sit alone and the search starts near 12/22. The first midpoint, about 0.773, wraps as AB / CD and is too tall, so the search discards all larger scales. At scale 0.9 the wrap instead gives A / BC / D and fits at height 10.8. This happens with mixed sizes because two tall runs can share a line at a larger scale.
- evidence: read
- severity: medium
- size: design
- cause: binary search assumes fitting is monotone across greedy reflow
- confidence: sure

## Trailing spaces stop hanging when an invisible soft hyphen follows them
- where: packages/text/src/layout/layoutLines.ts:237 (hungWidth)
- scenario: Right-align `word   \u00ad` and compare it with `word   `. At end of text the soft hyphen draws nothing and has zero advance. hungWidth stops at it anyway, so the spaces count toward width and the visible word shifts left. Its alignment should match the version without the invisible character.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts, packages/text/src/layout/lineBreak/wrapLines.ts
- size: function
- cause: trailing space detection stops at invisible discretionary characters
- confidence: sure

## An invisible soft hyphen extends a decoration across trailing spaces
- where: packages/text/src/layout/decorationMetrics.ts:125 (lineDecorations)
- scenario: Underline `word   \u00ad` without wrapping. The zero-width, invisible soft hyphen is treated as the last non-space glyph and its pen sits after the spaces. end() clips the underline at that pen, drawing across the three trailing spaces despite the promised edge skip.
- evidence: read
- severity: medium
- size: function
- cause: decoration clipping counts invisible control slots as ink boundaries
- confidence: sure

## RTL ligatures drift within their cells when letter spacing is applied
- where: packages/text/src/layout/shapedRuns.ts:98 (slotsFor)
- scenario: Shape Arabic lam-alef as one ligature spanning two graphemes, with bidi and nonzero letter spacing. The ligature draws from the logically first cell, which is placed to the right of the other cell. The offset back to the left subtracts the other cell's share of the untracked shaping advance, while the pen has also traversed the other grapheme's tracking. The entire ligature moves right by that tracking, rather than remaining anchored at the start of its combined visual span.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/shapedRuns.ts, packages/text/src/layout/layoutLines.ts
- size: design
- cause: RTL cluster origin estimated before tracking is applied
- confidence: sure

## The layout cache can publish into a runs entry reassigned during shaping
- where: packages/text/src/layout/layoutCache.ts:228 (cachedLayoutRuns)
- scenario: A shaper that lays out other labels, as supported by layoutCache.nested.test.ts, evicts the outer runs while shaping and then lays out another runs array at the same options. evictRuns puts the outer entry in the spare pool, and the nested layout takes it for the other array. On return, the outer call unshifts its variant into that same entry. The next identity hit for the other array returns the outer text's geometry.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutCache.ts, packages/text/src/layout/runsEntries.ts
- size: design
- cause: retained mutable cache entry can be recycled across engine callbacks
- confidence: sure

## A language tag change suppresses a dictionary word boundary in Thai
- where: packages/text/src/layout/lineBreak/wordBreaks.ts:54 (tailorWordBreaks)
- scenario: Set `ภาษาไทย` as two runs, `ภาษา` with inherited language and `ไทย` with explicit `th`. The dictionary can segment the joined phrase at the word boundary. The language change makes two independent segments, and the loops discard each segment's index-zero boundary, so the original no-break at the join survives. It wraps as one overwide word where the same phrase in one run can wrap.
- evidence: read
- severity: medium
- size: function
- cause: segmentation slices never reconsider their joins
- confidence: sure

## A transformed run that becomes empty shifts all following source offsets
- where: packages/text/src/layout/layoutEntries.ts:191 (measureInto)
- scenario: Put Turkish lowercase `I`, the combining dot above, and the following `X` in three styled runs. The contextual transform emits `i`, an empty run with source length 1, and `x`. With a loaded face the empty run never enters the inner loop that updates srcIndex, so the X cell starts at UTF-16 offset 1 instead of 2. Carets and source-range operations then address the removed dot where the X is drawn.
- evidence: read
- severity: medium
- size: line
- cause: mapped source length consumed only while emitting a cell
- confidence: sure

## Reversing an unshaped RTL cluster places a combining mark on the wrong side of its base
- where: packages/text/src/layout/layoutLines.ts:325 (placeLine)
- scenario: Lay out pointed Hebrew using a bidi engine and a bitmap face whose zero-advance niqqud glyph has a negative x-offset from the pen after its base, as atlas combining marks can. Visual order reverses the mark and base within their shared odd level. placeLine gives both the pen before the base's advance, moving the mark a full base advance left of where the glyph's offset puts it over the consonant. The mark should use the base's attachment pen after reordering.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts, packages/text/src/layout/bidiLines.ts
- size: function
- cause: visual iteration treats combining marks as independent pen positions
- confidence: likely

## Files read
packages/text/src/layout/arrayPool.ts
packages/text/src/layout/bidiKerning.ts
packages/text/src/layout/bidiLines.ts
packages/text/src/layout/bidiRegistry.ts
packages/text/src/layout/bidiSeam.ts
packages/text/src/layout/decorationMetrics.ts
packages/text/src/layout/engineGeneration.ts
packages/text/src/layout/engineSlot.ts
packages/text/src/layout/glyphQuads.ts
packages/text/src/layout/inkBox.ts
packages/text/src/layout/inkCells.ts
packages/text/src/layout/inkReach.ts
packages/text/src/layout/layoutCache.ts
packages/text/src/layout/layoutColumns.ts
packages/text/src/layout/layoutEntries.ts
packages/text/src/layout/layoutLines.ts
packages/text/src/layout/layoutOpts.ts
packages/text/src/layout/layoutRuns.ts
packages/text/src/layout/lineBreak/lineBreakTable.ts
packages/text/src/layout/lineBreak/lineBreaks.ts
packages/text/src/layout/lineBreak/wordBreaks.ts
packages/text/src/layout/lineBreak/wrapLines.ts
packages/text/src/layout/mirrorEntries.ts
packages/text/src/layout/outlineBox.ts
packages/text/src/layout/paintCache.ts
packages/text/src/layout/paintGroups.ts
packages/text/src/layout/paintRuns.ts
packages/text/src/layout/placedBoxes.ts
packages/text/src/layout/runsEntries.ts
packages/text/src/layout/runsKey.ts
packages/text/src/layout/shapedRuns.ts
packages/text/src/layout/shaperRegistry.ts
packages/text/src/layout/shaperSeam.ts
packages/text/src/layout/tabStops.ts
packages/text/src/layout/testing/fontFixtures.ts
packages/text/src/layout/testing/layoutAndPaint.ts
packages/text/src/layout/textFit.ts
packages/text/src/layout/textPoseLayout.ts

<!-- done: 16 findings, files read: 38 -->
