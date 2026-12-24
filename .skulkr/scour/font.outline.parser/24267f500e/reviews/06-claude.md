## A width-qualified face fills a weight slot the family has no plain face for, so outlines draw condensed where the SDF tier draws normal width
- where: packages/font/src/outline/localFonts.ts:166 (enableLocalFontOutlines)
- scenario: macOS Helvetica Neue ships "Condensed Black" but no plain Black. The dedupe keeps the least-qualified face per (family, weight, style) slot, and with nothing else in 900/normal it registers "Condensed Black" there. Text set `900 "Helvetica Neue"` below the outline threshold renders via canvas 2D, whose CSS matching keeps normal stretch and picks Bold; above the threshold it draws the condensed face. Glyph shapes and advances jump as the size crosses the threshold. A face with any width qualifier ("Condensed", "Compressed", "Wide", "Expanded") should not take a slot alone, or the slot should stay empty so the SDF tier keeps drawing it.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/localFonts.ts
- size: function
- cause: stretch qualifiers only rank faces, never exclude them
- confidence: likely

## "Roman" counts as a style qualifier, so a family's Book face takes 400 over its Roman face
- where: packages/font/src/outline/localFonts.ts:100 (styleQualifierCount), :63 (WEIGHT_WORDS)
- scenario: macOS Avenir has style strings "Book" and "Roman". Both parse to 400/normal. "book" is in WEIGHT_WORDS, so Book has 0 qualifiers. "roman" is not, so Roman has 1, and Book wins the 400 slot. In these families Book is the lighter face and Roman is the normal one. Outline-tier text in Avenir 400 draws lighter than the SDF tier's Roman draws below the threshold. "roman" (and "plain") belong with the 400 words, and when both Book and Roman/Regular exist, Book should not take 400.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/localFonts.ts
- size: line
- cause: weight-word table missing "roman"; Book treated as equal to Regular
- confidence: likely

## Files read
packages/font/src/outline/localFonts.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 2 findings, files read: 2 -->
