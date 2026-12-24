## Local font results can count registrations removed before the call returns
- where: packages/font/src/outline/localFonts.ts:269 (registerLocalFontOutlines)
- scenario: The glyph-ready subscriber in localFonts.test.ts removes Regular as it lands and replaces Bold with an app registration. The first request counts all three attempted registrations as faces, although only the local Italic registration survives. A family whose sole face is removed this way also remains in the returned list of families that now have an outline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: result counts attempted registrations before checking the surviving slots
- confidence: sure

## Named instance lookup can choose a translated subfamily over an available English name
- where: packages/font/src/outline/namedFace.ts:47 (nameRank)
- scenario: A variable font without an explicit instance PostScript name has Windows French and UK English subfamily records, in that order, and no US English or Macintosh English record. Looking up the name derived from the English subfamily fails because both Windows records receive the same rank and the French record wins in file order. The derived name should use the available English record.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Windows English ranking recognizes only the US locale
- confidence: sure

## Registering an already parsed font eagerly draws its .notdef glyph
- where: packages/font/src/outline/opentypeParser.ts:249 (createOpenTypeParser)
- scenario: A caller registers a lazily parsed CFF font whose .notdef charstring throws when drawn but whose table structure and mapped Latin glyphs are readable. The already-parsed path draws glyph zero to find the Path constructor and rejects the whole face. The bytes-only path gets Path from the module, so the same bad unused glyph need not prevent drawing the mapped glyphs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: version probe depends on executing a glyph from the input font
- confidence: likely

## Files read

packages/font/src/outline/localFonts.ts
packages/font/src/outline/nameTable.ts
packages/font/src/outline/namedFace.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 3 findings, files read: 4 -->
