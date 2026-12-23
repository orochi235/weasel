# Findings: font.outline_2

## A width-qualified face takes the plain family's slot when no plain face has that weight
- where: packages/font/src/outline/localFonts.ts:166 (enableLocalFontOutlines)
- scenario: macOS "Helvetica Neue" ships "Condensed Black" but no plain Black. `parseFontStyle("Condensed Black")` gives 900/normal, the collision pass has only that candidate, so it is registered as "Helvetica Neue" 900/normal, and `local(HelveticaNeue-CondensedBlack)` is set as the DOM `cssSrc`. Text in Helvetica Neue at weight 900 then renders condensed from outlines above the size threshold. Below it, the canvas/SDF tier asks CSS for weight 900 at normal stretch and gets the nearest normal-width face, which is Bold. So a size change across the threshold changes the text's width. `styleQualifierCount` only ranks candidates against each other. It never refuses a face whose qualifier (Condensed, Narrow, Compressed, Expanded…) names a different stretch.
- evidence: read
- severity: medium
- fix: packages/font/src/outline/localFonts.ts
- size: function
- cause: font-stretch qualifiers not part of the slot, only a tie-break
- confidence: likely

## Every named instance of an installed variable font gets registered, though the parser rejects all but the default
- where: packages/font/src/outline/localFonts.ts:174 (enableLocalFontOutlines)
- scenario: queryLocalFonts lists each named instance of a variable font (for example "Skia" Bold, or any installed variable family's Light/Bold) with its own postscriptName and the same file. Each one is registered with `createOpenTypeParser(postscriptName)`. At first glyph request, `createOpenTypeParser` throws "…is not the default instance of its variable font" (opentypeParser.ts:243) for every non-default instance. The slot goes to `failed` with a console warning per face, and that weight never renders from outlines. Meanwhile `faces`/`families` in the result count these as registered outline faces, and with `replace: true` they displace an app-registered face that would have worked. The module can't know a face is variable without reading the blob, but it registers faces the parser it picks is documented to refuse.
- evidence: read
- severity: low
- fix: packages/font/src/outline/localFonts.ts, packages/font/src/outline/opentypeParser.ts
- size: design
- cause: eager registration of faces the default parser refuses by design
- confidence: likely

## Embedding reports a CFF2 font's outlines as 'truetype'
- where: packages/font/src/outline/opentypeParser.ts:191 (embeddingOf)
- scenario: a font with a `CFF2` table and no `glyf` passes the parser (its CFF2 is checked at line 252). `outlines` is `t.cff && !t.glyf ? 'cff' : 'truetype'`. If opentype.js keeps the parsed CFF2 under a key other than `tables.cff`, `t.cff` is undefined, `outlines` comes back `'truetype'`, and an embedder writes a CFF-flavored sfnt as a TrueType font program. The test should be whether glyf is absent (or whether the sfnt carries `CFF `/`CFF2`, via `tableOf(sfnt, …)`), not opentype.js's table key.
- evidence: read (opentype.js source not present in this tree; its CFF2 table key is unverified)
- severity: low
- size: line
- cause: outline flavor read from parser's table naming, not the sfnt directory
- confidence: likely

## Files read
packages/font/src/outline/localFonts.ts
packages/font/src/outline/opentypeParser.ts

<!-- done: 3 findings, files read: 2 -->
