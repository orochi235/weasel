## Text outline preloading misses per-character fallback faces
- where: packages/text/src/textToPath.ts:215 (loadTextOutlines)
- scenario: A loaded Latin face is used for "A漢" and the CJK character is served by a fallback face with registered but unloaded outlines. Both preload passes query the Latin run's requested and resolved faces only. The subsequent textToPath can still throw outlines-loading for the CJK glyph and only then start its outline load.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: preload enumerates run faces rather than the faces of placed glyphs
- confidence: sure

## Backtracking cluster slots can drop the start of a decoration
- where: packages/text/src/textClusters.ts:119 (ruleCutter)
- scenario: Tight negative tracking on mixed-width letters can put successive pens at 0, 5, and -3, with the final slot ending at 6. Give only the third letter an underline. Layout produces the rule from -3 to 6, but processing the first slot advances handedOut to 5 despite that slot covering none of the rule before 0. The final slot emits only 5 to 6 of the backing rule, so the section from -3 to 0 disappears.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: a single rightmost coordinate is treated as coverage even after the pen moves left of the first slot
- confidence: sure

## Text stroke documentation omits supported screen-pixel widths
- where: packages/text/src/textStyle.ts:205 (TextPaint)
- scenario: A caller looking for a zoom-invariant text outline is told the stroke width is in world units. TextPaint.stroke accepts Stroke, whose width accepts a screen length such as { px: 2 }, alongside world-unit widths.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: text-specific documentation describes only one supported stroke width unit
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 3 findings, files read: 7 -->
