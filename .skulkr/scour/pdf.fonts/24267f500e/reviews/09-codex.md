## Backdrop replay drops valid occurrences of a reused group
- where: packages/pdf/src/drawCommands.ts:70 (kept)
- scenario: Reuse one group object first near the page root and again past the nesting limit, then draw a hooked destination-dependent composite over the first occurrence. The normal stream paints the first occurrence and drops the deep one, but the replay filters both by object identity. The replacement raster loses the valid occurrence where it needs the backdrop.
- evidence: read
- severity: low
- size: design
- cause: dropped state keyed by command identity instead of occurrence
- confidence: sure

## Whole-font embedding changes valid PostScript names
- where: packages/pdf/src/fonts/embedFont.ts:38 (baseFontName)
- scenario: Register a TrueType face whose internal PostScript name is `Brand+Text` and export with `subsetFonts: false`. The PDF calls it `BrandText` in both font dictionaries and the descriptor while the original embedded program still calls it `Brand+Text`. The plus is valid in the TrueType PostScript name, and the PDF's name writer can serialize it.
- evidence: read
- severity: low
- size: line
- cause: valid name characters stripped before PDF name encoding
- confidence: sure

## TrueType validation accepts a point flag run longer than the glyph
- where: packages/pdf/src/fonts/subset.ts:82 (checkSimple)
- scenario: An imported damaged font has a simple glyph declaring three points but its first flag repeats for four points. The validator clips the repeat to three and accepts a record with only three points' worth of coordinate data. Both whole embedding and subsetting can pass the malformed glyph to PDF readers instead of taking the malformed-face fallback.
- evidence: read
- severity: low
- size: line
- cause: excess repeat count silently clamped
- confidence: sure

## Composite glyph validation accepts circular references
- where: packages/pdf/src/fonts/subset.ts:200 (checkTrueType)
- scenario: An imported damaged font has two composite glyphs that name each other as components. Both IDs are in range, so validation accepts them and the subsetter's visited set copies the cycle into the output. The glyph cannot resolve to outlines in the embedded font, and the writer bypasses its malformed-face fallback.
- evidence: read
- severity: low
- size: function
- cause: component IDs checked without checking graph cycles
- confidence: sure

## Composite validation can miss truncated instructions
- where: packages/pdf/src/fonts/subset.ts:113 (componentsOf)
- scenario: A composite glyph sets WE_HAVE_INSTRUCTIONS on an early component and leaves it clear on the last component. The flag can be set on any component. If the record cuts off before its instructions, the last-component-only test lets the invalid record through to the embedded font.
- evidence: read
- severity: low
- size: function
- cause: instruction flag read from last component only
- confidence: sure

## Files read

packages/pdf/src/color.ts
packages/pdf/src/content.ts
packages/pdf/src/coverage.ts
packages/pdf/src/deflate.ts
packages/pdf/src/drawCommands.ts
packages/pdf/src/export.ts
packages/pdf/src/fonts/embedFont.ts
packages/pdf/src/fonts/fontSource.ts
packages/pdf/src/fonts/sfnt.fixture.ts
packages/pdf/src/fonts/subset.ts
packages/pdf/src/fonts/toUnicode.ts

<!-- done: 5 findings, files read: 11 -->
