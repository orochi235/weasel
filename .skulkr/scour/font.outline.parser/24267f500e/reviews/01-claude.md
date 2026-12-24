## enableLocalFontOutlines registers every named instance of an installed variable font, though the parser it attaches rejects all but the default one
- where: packages/font/src/outline/localFonts.ts:177 (enableLocalFontOutlines)
- scenario: a machine with a variable font installed (macOS ships several, e.g. Skia or SF Pro). `queryLocalFonts()` lists each named instance as its own FontData ("Skia-Regular-Bold", "Skia-Regular-Light", …), all from the one file. Each one is registered with `createOpenTypeParser(font.postscriptName)`. At the first glyph request, `opentypeParser.ts:250` sees `fvar`, finds that the name is not nameID 6, and rejects. So each non-default instance becomes a registration that can never load. It still counts in `faces` and `families`, and the registry warns once per slot. Under `replace: true` it also displaces a working face the app had registered for that variant. Instead, these instances should be skipped (and left out of the counts) at registration time, or the parser should be able to draw them.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/localFonts.ts
- size: function
- cause: registration doesn't check what the parser accepts
- confidence: likely

## A style word that glues a width to a weight ("CondensedBold") is not counted as a qualifier, so the condensed face can take the plain face's slot
- where: packages/font/src/outline/localFonts.ts:110 (styleQualifierCount)
- scenario: a family whose `style` strings have no spaces, "Bold" and "CondensedBold". Both parse to 700/normal. In `styleQualifierCount("CondensedBold")` the single word "condensedbold" goes through `weightOf`, which substring-matches "bold", so the word is treated as a weight and the count is 0, the same as for "Bold". The tie keeps whichever came first in `queryLocalFonts` order (sorted by PostScript name), so the Condensed face can be registered for the family's 700 slot. Expected: the plain "Bold" wins. The weight test should match a whole word, not a substring.
- evidence: read
- severity: low
- fix: packages/font/src/outline/localFonts.ts
- size: function
- cause: substring weight match reused for word classification
- confidence: likely

## Files read
packages/font/src/outline/localFonts.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 2 findings, files read: 2 -->
