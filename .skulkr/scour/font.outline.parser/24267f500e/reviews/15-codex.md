## Local font registration reports families that a synchronous subscriber removed
- where: packages/font/src/outline/localFonts.ts:250 (registerLocalFontOutlines)
- scenario: A glyph-ready subscriber unregisters Inter Regular as it lands, as in localFonts.test.ts's takeover scenario. If Regular is the only selected Inter face, the result still lists Inter among families that now have an outline and reports one face. The family should be absent and the face count should be zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: result accounting ignores synchronous registry changes
- confidence: sure

## Compound Wide styles can occupy the normal-width outline slot
- where: packages/font/src/outline/localFonts.ts:95 (STRETCHED)
- scenario: An installed face advertises the style "Extra Wide Bold". The qualifier cleanup leaves "extrawide", which the width check accepts. If the family has no plain Bold face, the extra-wide outline fills the 700 normal slot even though outline registration is meant to omit faces with these width qualifiers.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wide abbreviation matched only as a complete residual word
- confidence: sure

## A truncated UTF-16 name can be mistaken for a different face's PostScript name
- where: packages/font/src/outline/nameTable.ts:48 (decodeName)
- scenario: A collection member's UTF-16BE name record ends with one byte of its final character because the stored length is odd. Decoding silently drops that byte and returns a shorter name. If that prefix is the requested name, faceNamed can select the damaged member in place of a later member with that exact name. The incomplete UTF-16 record should be skipped.
- evidence: read
- severity: low
- fix:
- size: line
- cause: odd-length UTF-16 records are decoded as valid prefixes
- confidence: sure

## UK English instance names can lose to translated names
- where: packages/font/src/outline/namedFace.ts:47 (nameRank)
- scenario: A variable font has Windows French and UK English records for its Bold subfamily, in that order, with no US English record or explicit instance PostScript name. Both records receive the same rank, so the parser derives "Family-Gras" and rejects an installed instance advertised as "Family-Bold", even though the table has an English name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: English ranking recognizes only the US Windows locale
- confidence: sure

## The pre-parsed path probes a glyph before checking the font bytes
- where: packages/font/src/outline/opentypeParser.ts:249 (createOpenTypeParser)
- scenario: An app follows the pre-parsed registration path with an opentype.js CFF font whose lazy .notdef outline fails when drawn. The parser tries to draw glyph zero just to obtain a Path constructor before reaching its CFF checks or deciding if it needs a constructor for an instance. A static face with usable ordinary glyphs can fail altogether, while the built-in byte path obtains Path without touching .notdef.
- evidence: read
- severity: low
- fix:
- size: function
- cause: eager constructor discovery through a lazy glyph
- confidence: likely

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 5 findings, files read: 4 -->
