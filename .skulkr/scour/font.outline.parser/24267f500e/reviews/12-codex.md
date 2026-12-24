## The reported families can include a family whose last outline was removed during registration
- where: packages/font/src/outline/localFonts.ts:250 (registerLocalFontOutlines)
- scenario: A glyph-ready subscriber calls unregisterFontOutlines when a single-face family appears, using the synchronous callback pattern exercised in localFonts.test.ts. The result still lists the family even though it has no outline face when the promise resolves.
- evidence: read
- severity: low
- fix:
- size: function
- cause: result tracks attempted families before registry callbacks run
- confidence: sure

## British English names can lose to translations when deriving an instance's PostScript name
- where: packages/font/src/outline/namedFace.ts:47 (nameRank)
- scenario: A variable font without explicit instance PostScript names has French and British English Windows subfamily records, with the French record first and no US English or Macintosh English record. The ranking ties the two and picks the French subfamily. A caller requesting the derived name containing the English subfamily, such as Family-Bold, gets a missing-instance error even though the table has the English name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: English ranking recognizes only the US Windows locale
- confidence: sure

## The stored default face skips GDEF kerning deltas that apply at the default coordinates
- where: packages/font/src/outline/opentypeParser.ts:267 (createOpenTypeParser)
- scenario: Open a variable font at its stored default whose GPOS adjustment references a GDEF variation region with zero peak on one axis and nonzero support at the default on another valid region configuration, such as an all-zero neutral region carrying a constant adjustment. The stored face passes no delta reader and loses the adjustment. The same coordinates reached through a named instance with a distinct PostScript name use the reader and apply it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: variation reader is initialized only for explicitly selected instances
- confidence: likely

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 3 findings, files read: 4 -->
