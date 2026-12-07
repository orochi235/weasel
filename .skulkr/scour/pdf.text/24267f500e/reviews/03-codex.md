## Outlined strokes leave a line-colored silhouette under custom marker paints
- where: packages/pdf/src/strokeOps.ts:116 (writeStroke)
- scenario: Export a gradient stroke with an end marker filled with a translucent solid color. strokeToPath unions the custom marker fill into the gradient shaft, and writeStroke then paints the translucent marker again over it. The gradient shows through where the page should show through. With a marker filled in line paint and given a custom outline, the fill is also emitted a second time.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: function
- cause: marker geometry unioned before paint selection
- confidence: sure

## Dash density counts the shaft ends removed by markers
- where: packages/pdf/src/strokeOps.ts:66 (writeNative)
- scenario: Choose marker insets that remove a large part of a straight shaft and a dash spacing for which the full path exceeds MAX_DASH_RUNS but the inset shaft stays below it. PDF drops the dash, while the renderer measures the unwindowed shaft after marker insets and keeps it dashed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dash cap measured before marker insets
- confidence: sure

## A non-finite dash offset erases the phase of a trimmed shaft
- where: packages/pdf/src/strokeOps.ts:42 (strokeStyleOps)
- scenario: Trim 5 points from the start of a long line with dash [4, 2] and dashOffset NaN. Passing 5 + NaN to dashPhase resets the phase to zero, so the visible line starts with 4 points of ink. The renderer normalizes the offset separately to zero, preserves the 5-point trim phase, and starts with a 1-point gap.
- evidence: read
- severity: low
- fix:
- size: line
- cause: offset normalized after adding trim phase
- confidence: sure

## Marker gradients resolve against the placed bounds and lose the head's rotation
- where: packages/pdf/src/strokeOps.ts:110 (writeStroke)
- scenario: Put a marker with a default bounding-box linear gradient at the end of a vertical line. The PDF helper resolves the gradient on the axis-aligned box after placing the head, so a left-to-right gradient stays horizontal. The renderer resolves against the unplaced head and carries its gradient through the placement, making the ramp turn with the head.
- evidence: read
- severity: medium
- fix: packages/renderer/src/markerCommands.ts
- size: function
- cause: marker paint resolved after placement
- confidence: sure

## Native text strokes ignore glyph trim windows
- where: packages/pdf/src/textSegment.ts:258 (writeSegment)
- scenario: Export a solid outlined letter with stroke trim { start: 0, end: 0.5 } in an embeddable face. The renderer cuts each glyph's stroke at its trim, but PDF chooses native text stroking and outlines the entire letter. Making the same stroke non-native sends it through the outline path that honors trim.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: native text eligibility ignores stroke trim
- confidence: sure

## Unicode word separators disappear from the PDF character map
- where: packages/pdf/src/textOps.ts:110 (writeText)
- scenario: Export French text such as “10 €” with a U+202F narrow no-break space and an embeddable face that maps it. PDF preserves the layout gap but emits no character for the separator. Readers can only infer a generic space from the gap or concatenate the characters. Ordinary and U+00A0 spaces take the glyph path and keep their mapping.
- evidence: read
- severity: medium
- fix: packages/pdf/src/textOutlines.ts
- size: function
- cause: whitespace filter precedes selectable space handling
- confidence: sure

## A valid stroke width rounds to a device hairline
- where: packages/pdf/src/strokeOps.ts:28 (strokeStyleOps)
- scenario: Export a 10-point line at identity with positive width 0.00004. The four-decimal write emits 0 w, which PDF draws as a device hairline, visibly wider than the requested nearly inkless line. PDF needs either sufficient width precision or an explicit decision to omit that ink.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric zero has special line width semantics
- confidence: sure

## Equivalent language tags prevent catalog language inference
- where: packages/pdf/src/writePdf.ts:142 (writePages)
- scenario: Export two otherwise identical English runs tagged en-US and en-us without opts.lang. Both tags identify the same language, yet the set has two entries and the catalog omits /Lang. The writer already treats those spellings as equivalent when a document language is supplied.
- evidence: read
- severity: low
- fix: packages/pdf/src/textOps.ts
- size: line
- cause: case-sensitive aggregation of BCP 47 tags
- confidence: sure

## Dropped text can change the inferred document language
- where: packages/pdf/src/textOps.ts:141 (writeText)
- scenario: Export an English command followed by a French command with a NaN x. The French language enters ctx.langs before the text matrix write throws. Command rollback removes the French text but leaves its language in the set, so the document loses the English /Lang that all surviving text shares.
- evidence: read
- severity: low
- fix: packages/pdf/src/drawCommands.ts
- size: function
- cause: language tracking outside command rollback
- confidence: sure

## Page size validation accepts sides below the stated minimum
- where: packages/pdf/src/writePdf.ts:74 (hasArea)
- scenario: Pass a width of 0.00006 points. The documented minimum input is 0.0001 points, but validation accepts it because the number rounds to 0.0001. As a result, the smallest accepted input depends on serialization rounding instead of the stated boundary.
- evidence: read
- severity: low
- fix:
- size: line
- cause: serialized value checked instead of input threshold
- confidence: sure

## Adding an outline-only stroke can erase a drawable text fill
- where: packages/pdf/src/textSegment.ts:264 (writeSegment)
- scenario: Give writePdf a face with working TrueType embedding and an outline callback that returns null. A filled letter exports normally. Add an inner-aligned stroke and the writer switches the whole run to invisible text plus outline painting. The missing outline now drops the ordinary solid fill too, although the already embedded glyph can paint the fill on its own.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback couples independent fill and stroke
- confidence: sure

## A segment applies the longest glyph's dash cap to every glyph
- where: packages/pdf/src/textSegment.ts:284 (writeSegment)
- scenario: Set “Wi” in a face where the W outline is longer than the i outline, with a dash pitch between their 100,000-run cap thresholds. The renderer makes the W stroke solid and keeps the i dashed. PDF makes both solid because it sets a single stroke style from the W outline for the whole segment.
- evidence: read
- severity: low
- fix:
- size: function
- cause: segment-wide dash cap for per-glyph strokes
- confidence: sure

## Files read

packages/pdf/src/strokeOps.ts
packages/pdf/src/testing/noFonts.ts
packages/pdf/src/textOps.ts
packages/pdf/src/textOutlines.ts
packages/pdf/src/textSegment.ts
packages/pdf/src/writePdf.ts

<!-- done: 12 findings, files read: 6 -->
