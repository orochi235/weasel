## Abbreviated widths can occupy normal-width slots
- where: packages/font/src/outline/localFonts.ts:95 (STRETCHED)
- scenario: A family exposes a face with the style "XCond Bold" (extra-condensed bold). The qualifier pass leaves "xcond", which passes the width filter, and that face can fill the 700/normal slot even though the canvas tier asks for normal width.
- evidence: read
- severity: low
- fix:
- size: function
- cause: width filter only recognizes the bare abbreviation
- confidence: sure

## An odd-length UTF-16 name can masquerade as a valid PostScript name
- where: packages/font/src/outline/nameTable.ts:47 (decodeName)
- scenario: A collection member has a damaged UTF-16 name ID 6 whose final code unit is cut to one byte, followed by an intact Macintosh record for the same name. The decoder returns the truncated prefix as a nonempty name. The collection lookup accepts that first result and cannot find the member by its intact PostScript name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: decoder silently discards a trailing byte
- confidence: sure

## British English instance names can lose to unrelated translations
- where: packages/font/src/outline/namedFace.ts:47 (nameRank)
- scenario: A variable font with no explicit instance PostScript name has Windows name records for French and British English, with French first in file order and no US English record. Both records tie, so a request by the English-derived name such as "Example-Bold" can fail because the resolver only generated "Example-Gras".
- evidence: read
- severity: low
- fix:
- size: function
- cause: English ranking recognizes only Windows locale 0x0409
- confidence: sure

## The kerning fallback can reactivate GPOS pairs excluded for a named instance
- where: packages/font/src/outline/opentypeParser.ts:143 (createOutlineFace)
- scenario: A variable font uses a GPOS FeatureVariations substitution to remove its default pair lookup in a named instance, as exercised by the GPOS reader's feature-substitution test. The instance-aware reader returns null after the removal. The fallback calls opentype.js's GPOS-aware getKerningValue on the default parsed font, so a default type-2 pair can still move glyphs in that instance. The fallback should consult legacy kerning only.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: GPOS-aware fallback used in place of legacy kerning
- confidence: likely

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 4 findings, files read: 4 -->
