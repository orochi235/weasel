## An invalid CSS override hides the painted base and leaves the pointer invisible
- where: packages/cursor/src/cursorSink.ts:157 (createCursorSink)
- scenario: On a canvas showing a world-sized brush, pass a bare CSS override with a typo such as `grabing` through resolveCursor and setOverride. The sink suppresses the painted brush and the browser ignores the invalid assignment, leaving the previous native `none` in place. A rejected CSS assignment should leave the previous cursor visible.
- evidence: read
- severity: medium
- size: function
- cause: painted state changes before CSS acceptance is known
- confidence: sure

## Hotspot math rejects valid expressions whose units cancel
- where: packages/cursor/src/cssMath.ts:110 (product)
- scenario: With CSS typed arithmetic, a fallback of `url(cursor.png) calc(2 * 6px / 3px) 0, grab` is accepted, while the equivalent `url(cursor.png) calc(2 / 3px * 6px) 0, grab` throws. Both expressions have numeric result 4 and can specify the same hotspot.
- evidence: read
- severity: low
- size: design
- cause: intermediate types cannot represent inverse dimensions
- confidence: sure

## A trailing CSS comment that runs to EOF makes baking throw
- where: packages/cursor/src/cssTokens.ts:23 (scan)
- scenario: Bake a cursor with fallback `grab /* use the native grab cursor`. CSS consumes the comment to EOF and reads the keyword grab. The scanner requires a closing delimiter and leaves slash and star tokens after grab, so bakeFallback rejects the declaration.
- evidence: read
- severity: low
- size: line
- cause: comment rule requires explicit terminator
- confidence: sure

## An upright bake accepts a noncircular arc outside the cursor path dialect
- where: packages/cursor/src/path.ts:26 (readCursorPath)
- scenario: Give bakeCursor a 24-unit custom stroke glyph with `M 8 12 A 4 2 0 0 1 16 12`. The upright bake emits the ellipse, and placeCursorPath accepts it too. The documented circular-arc restriction should reject the path consistently. The existing refusal when measuring the same ellipse is correct.
- evidence: read
- severity: low
- fix: packages/cursor/src/types.ts
- size: function
- cause: arc shape validation lives only in the bounds walker
- confidence: sure

## A fallback pasted as nonbreaking spaces silently becomes the default cursor
- where: packages/cursor/src/bake.ts:54 (bakeFallback)
- scenario: Paste a nonbreaking space from formatted text into a cursor fallback field and pass it to bakeCursor. JavaScript trim treats it as blank, but the CSS tokenizer reads it as a non-ASCII identifier and it is no cursor keyword. The fallback should throw as it does for other invalid identifiers.
- evidence: read
- severity: low
- size: line
- cause: JavaScript trim and CSS whitespace rules differ
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/glyphs.ts
packages/cursor/src/index.ts
packages/cursor/src/mark.ts
packages/cursor/src/paint.ts
packages/cursor/src/paintedCursorState.ts
packages/cursor/src/path.ts
packages/cursor/src/pbt.fixture.ts
packages/cursor/src/registry.ts
packages/cursor/src/resolve.ts
packages/cursor/src/types.ts

<!-- done: 5 findings, files read: 16 -->
