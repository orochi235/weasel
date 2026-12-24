## enableLocalFontOutlines registers every named instance of an installed variable font, though the parser rejects all but the default one
- where: packages/font/src/outline/localFonts.ts:178 (enableLocalFontOutlines)
- scenario: an installed variable font whose named instances `queryLocalFonts()` lists as separate faces (Windows 11's "Segoe UI Variable", an installed "Inter Variable"): each instance gets a registration with `createOpenTypeParser(font.postscriptName)`. At first glyph request, `opentypeParser.ts:243` throws "... is not the default instance of its variable font" for every instance but the default. The call still reports those faces in `faces` and their family in `families`, and the slot holds a registration that can never load. The caller is told outlines are on for weights that will only ever fail. Expected: skip or count apart the instances the parser cannot draw, or draw them.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/localFonts.ts, packages/font/src/outline/opentypeParser.ts
- size: design
- cause: eager registration can't see the fvar check, which runs only when the bytes are parsed
- confidence: likely

## A face's embedding ascent/descent come from hhea while the face's own ascender comes from faceMetrics, so the two disagree
- where: packages/font/src/outline/opentypeParser.ts:199 (embeddingOf)
- scenario: a font with USE_TYPO_METRICS set, or with typo metrics that differ from hhea: `createOutlineFace` sets `ascender` from `faceMetricsFromTables` (line 99), but `embedding().ascent`/`descent` use `font.ascender`/`font.descender` (hhea) whenever those are finite. They fall back to the faceMetrics values only when hhea states none. A document written from `embedding()` describes different vertical metrics than the face used to set the text. Expected: one source for the face's ascent and descent.
- evidence: read
- severity: low
- size: line
- cause: the same metric decided in two places
- confidence: likely

## "ExtraHeavy" / "UltraHeavy" parse as 900, not 950 like ExtraBlack
- where: packages/font/src/outline/localFonts.ts:55 (WEIGHT_WORDS)
- scenario: `parseFontStyle('ExtraHeavy')` → "extraheavy" matches only `heavy` → 900. In a family that also has "Heavy", both faces then land on the 900 slot and one is dropped. Expected: 950, matching extrablack/ultrablack.
- evidence: read
- severity: low
- size: line
- cause: missing table entries
- confidence: sure

## Files read
packages/font/src/outline/localFonts.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 3 findings, files read: 2 -->
