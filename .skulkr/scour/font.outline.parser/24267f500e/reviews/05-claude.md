## A CFF2 face's embedding reports `outlines: 'truetype'`, so PDF export embeds a CFF2 program as a TrueType font
- where: packages/font/src/outline/opentypeParser.ts:204 (embeddingOf)
- scenario: register a CFF2 OpenType font (a variable OTF such as Source Sans 3 VF `.otf`, or any `CFF2` table). opentype.js stores a table whose header major version is 2 under `font.tables.cff2`, not `tables.cff` (node_modules/opentype.js/dist/opentype.mjs:7213-7216). `t.cff && !t.glyf` is then false and the embedding says `'truetype'`. `packages/pdf/src/fonts/embedFont.ts:220` embeds every `'truetype'` + embeddable face as TrueType, so the PDF carries a font with no `glyf` under a TrueType descriptor and its text renders blank or as fallback in readers; `packages/svg/src/textModes.ts:119` likewise takes the non-CFF path. It should report `'cff'` (or a distinct value) so those consumers draw outlines instead.
- evidence: read
- severity: medium
- size: line
- cause: checks only `tables.cff`, not `tables.cff2`
- confidence: sure

## `outlinesEmbeddable` ignores fsType's No Subsetting bit, so a font that forbids subsetting is subset into PDFs
- where: packages/font/src/outline/opentypeParser.ts:186 (outlinesEmbeddable)
- scenario: a face whose OS/2 `fsType` sets 0x0100 (No subsetting) with installable or editable embedding reports `embeddable: true`; the PDF writer subsets embedded fonts by default, which that bit forbids. It should report the face as not embeddable-by-subset (or let the writer embed it whole), as it already does for 0x0200 Bitmap only.
- evidence: read
- severity: low
- fix: packages/font/src/outline/opentypeParser.ts, packages/font/src/outline/OutlineFace.ts
- size: function
- cause: one fsType bit unhandled
- confidence: likely

## `families` in the result omits a family whose installed faces were all kept, though the doc says it lists every family that now has an outline face
- where: packages/font/src/outline/localFonts.ts:179 (enableLocalFontOutlines)
- scenario: the app registered outlines for "Inter" 400/normal itself; the machine has Inter installed with only that face. The call counts it in `kept` and skips `families.add`, so `families` lacks "Inter" although Inter has an outline face, contradicting `LocalFontOutlinesResult.families` ("Families that now have at least one outline face"). A consumer building its outline-capable font menu from `families` drops it.
- evidence: read
- severity: low
- size: line
- cause: `families.add` placed after the `kept` continue
- confidence: sure

## "Roman" and similar plain-face style names count as qualifiers, so the plain face can lose its slot to a styled one
- where: packages/font/src/outline/localFonts.ts:106 (styleQualifierCount)
- scenario: a family whose 400 upright face is styled "Roman" (Linotype/Adobe naming: Iowan Old Style, Palatino, Frutiger, Helvetica "55 Roman") beside another 400 upright face like "Titling" or "Display": both count one qualifier, so the tie goes to whichever `queryLocalFonts` listed first, and the Titling face can become the family's 400/normal outlines. "Roman" (and "Plain", "Upright") names the plain member and should count zero, as "Regular" and "Book" do.
- evidence: read
- severity: low
- size: line
- cause: plain-face words missing from the non-qualifier set
- confidence: likely

## Files read
packages/font/src/outline/localFonts.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 4 findings, files read: 2 -->
