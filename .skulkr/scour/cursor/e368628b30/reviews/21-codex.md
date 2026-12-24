## Padding can make a cursor image exceed the native size limit
- where: packages/cursor/src/bake.ts:130 (bakeCursor)
- scenario: Bake a radius-bearing glyph with box 256, hotspot [128, 128], radius 115, and a stroked circle of radius 115 centered in the box with width 20, at size 128. The glyph fits at authored weight, but chrome weighting doubles the halo's reach to 22.6 glyph units. This adds five CSS pixels of padding on each side and emits a 138px image that Chrome drops. The baker should refuse the oversized image.
- evidence: read
- severity: low
- fix:
- size: line
- cause: size cap checked before padding
- confidence: sure

## Invalid image-set math can invalidate the whole baked cursor
- where: packages/cursor/src/fallback.ts:64 (fallbackKeyword)
- scenario: Set a fallback of `image-set(url(cursor.png) calc(1x + 2)), pointer`. Adding a unitless number to a resolution does not produce a CSS resolution. The checker sees a resolution operand and balanced parentheses and accepts the string, so the invalid fallback is appended to the valid baked URL and the browser can reject the whole cursor declaration. The API promises a RangeError for invalid lists.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: resolution math checks token shape without checking operand types
- confidence: sure

## CRLF after a hexadecimal escape can split a valid fallback keyword
- where: packages/cursor/src/fallback.ts:3 (scan)
- scenario: Pass a fallback whose actual text is backslash, `70`, CRLF, then `ointer`. CSS normalizes CRLF to one newline before tokenizing, so the escape consumes the newline and the keyword is pointer. The cursor scanner consumes only CR as the escape terminator and splits the rest at LF, causing bakeFallback to throw.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing CSS input newline normalization
- confidence: sure

## Mark placement can draw path segments the source path never drew
- where: packages/cursor/src/mark.ts:15 (placeCursorPath)
- scenario: An authored mark contains `M 2 2 L 4 4 ! L 8 8` after an accidental punctuation edit. SVG stops at the invalid character. The tokenizer flags the first L as stray, but placement ignores the flag, returns clean commands including the second L, and draws extra geometry where it should reject the malformed source.
- evidence: read
- severity: low
- fix:
- size: line
- cause: discarded tokenizer error flag
- confidence: sure

## Mirroring an arc through the origin writes invalid arc radii
- where: packages/cursor/src/mark.ts:31 (placeCursorPath)
- scenario: Use the public scaling helper to rotate an authored arc 180 degrees about the center of a 24-unit box with `placeCursorPath('M 6 12 A 6 6 0 0 1 18 12', -1, 24, 24)`. The endpoints land correctly but the resulting radii are both -6, which is invalid SVG path syntax. Uniform negative scaling should keep positive radius magnitudes and preserve the sweep.
- evidence: read
- severity: low
- fix:
- size: line
- cause: signed coordinate scale applied to radius magnitudes
- confidence: sure

## Fit checks continue reading after a path error that stops SVG drawing
- where: packages/cursor/src/types.ts:95 (walk)
- scenario: An authored stroke path is `M 8 12 L 16 12 ! L 25 12`. SVG draws the valid segment then stops at the typo. The fit walker treats the path as well formed and uses x=25 to reject a rotation, while the upright bake silently uses the truncated path. The fit checks should detect malformed arguments instead of classifying geometry from a segment SVG never draws.
- evidence: read
- severity: low
- fix:
- size: line
- cause: discarded tokenizer error flag
- confidence: sure

## Retargeting the painted sink during detachment can leave an old state active
- where: packages/cursor/src/cursorSink.ts:94 (writePainted)
- scenario: Start with a painted base on state A. Switch the target to B and call setBase again. A subscriber on A's clearing notification switches the target to C and calls setBase synchronously. The nested write installs the base on C, then the outer write resumes with its captured B and assigns paintedTo to B. C keeps the base after the call and a later release clears only B.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale target captured across synchronous notifications
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/glyphs.ts
packages/cursor/src/index.ts
packages/cursor/src/mark.ts
packages/cursor/src/paint.ts
packages/cursor/src/paintedCursorState.ts
packages/cursor/src/pbt.fixture.ts
packages/cursor/src/registry.ts
packages/cursor/src/resolve.ts
packages/cursor/src/types.ts

<!-- done: 7 findings, files read: 13 -->
