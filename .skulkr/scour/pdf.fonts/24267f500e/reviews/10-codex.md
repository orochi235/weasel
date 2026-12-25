## Composite backdrops replay groups the writer already skipped
- where: packages/pdf/src/drawCommands.ts:70 (kept)
- scenario: Export with a raster hook that rejects an effects group on its first call but accepts a later backdrop composite. The first group leaves no operators and is reported skipped, yet the later hook receives it as a backdrop child and can paint it into the PDF. The backdrop should exclude the group whose raster failed.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: raster skips never enter the dropped set
- confidence: sure

## An overlong TrueType point-flag repeat passes validation
- where: packages/pdf/src/fonts/subset.ts:82 (checkSimple)
- scenario: A custom font's one-point glyph has a repeated flag that declares two points. The validator clips the repeat to one and accepts coordinates for just that point. The subset copies the original overlong repeat into the PDF, where a font decoder can reject the glyph. The face should take the malformed-font fallback.
- evidence: read
- severity: low
- size: line
- cause: invalid repeat run silently clamped
- confidence: sure

## Composite instructions can escape the glyph record bounds check
- where: packages/pdf/src/fonts/subset.ts:113 (componentsOf)
- scenario: A two-component glyph sets WE_HAVE_INSTRUCTIONS on the first component and ends immediately after the second component's arguments, with no instruction length field. A reader that honors the bit on any component expects the field after the last component. The validator tests only the last flags word and the subset embeds the truncated record.
- evidence: read
- severity: low
- size: function
- cause: instruction flag overwritten at each component
- confidence: sure

## A cyclic composite is accepted and embedded
- where: packages/pdf/src/fonts/subset.ts:200 (checkTrueType)
- scenario: A TrueType glyph refers to itself as its sole component, as in the accepted self-reference in subset.check.test.ts. An in-range id passes validation and the subset's visited set terminates the walk, but the output still contains the cyclic outline. A PDF decoder cannot expand that glyph. The font should be rejected at embedding validation.
- evidence: read
- severity: low
- fix: packages/pdf/src/fonts/subset.check.test.ts
- size: function
- cause: component bounds checked without checking for cycles
- confidence: sure

## The TrueType fixture and validator accept a maxp table for the wrong outline format
- where: packages/pdf/src/fonts/subset.ts:188 (checkTrueType)
- scenario: A glyf-based face with a maxp table truncated to its six-byte prefix passes validation. The subset preserves that short table and publishes a TrueType font without the required version 1.0 maxima. The fixture also masks this by constructing a six-byte version 0.5 maxp for every glyf-based test face.
- evidence: read
- severity: low
- fix: packages/pdf/src/fonts/sfnt.fixture.ts
- size: function
- cause: maxp checked only through numGlyphs
- confidence: sure

## Color matrices change the interpolation of scaled texture fills
- where: packages/pdf/src/color.ts:36 (foldPixels)
- scenario: Enlarge a linearly sampled opaque black-to-white texture inside a group whose color matrix doubles RGB. At the midpoint the renderer samples gray first and doubles it to white. PDF doubles and clamps the source texels first, leaving the same black and white endpoints, then interpolates back to gray. This leaves a visible dark band where the renderer already reaches white.
- evidence: read
- severity: medium
- fix: packages/pdf/src/images.ts
- size: design
- cause: clamped color transform baked before texture filtering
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

<!-- done: 6 findings, files read: 11 -->
