## Hotspots that round onto the far edge lose a pixel
- where: packages/cursor/src/bake.ts:161 (bakeFrame)
- scenario: Bake a 24-unit custom glyph at its default 24 px with hotspot [23.75, 12] and paint fully inside the box. The x coordinate rounds to pixel 24, but the padding calculation uses 23.75 and allocates no pad. The final clamp silently pins the hotspot to pixel 23. A hotspot authored at x=24 gets a padded image and preserves its placement even though both coordinates round to the same pixel before padding.
- evidence: read
- severity: low
- size: function
- cause: padding and serialization use different hotspot rounding
- confidence: sure

## Clearing a sink override also erases an override written later by another owner
- where: packages/cursor/src/cursorSink.ts:70 (paintedWriter)
- scenario: Set a painted base through the sink, then set its CSS grab override. Another writer then sets a painted override directly on the same PaintedCursorState. Clearing the sink's override calls clearOverrides because the sink owns the base, erasing the later writer's entry and revealing the base. The owner-entry ruling says clearing a sink override preserves an override written later.
- evidence: read
- severity: medium
- size: function
- cause: clearing one override uses the same store-wide clear as detachment
- confidence: sure

## Synchronous cursor updates can restart the same unfinished CSS probe indefinitely
- where: packages/cursor/src/cursorSink.ts:187 (elementWriter)
- scenario: A custom element's style observer synchronizes the base cursor when the inline cursor changes to grab, using setBase with the current tool cursor. On the first grab override, the probe's assignment fires that observer. The nested write restores the pre-probe value, then probes grab again because the first write has yet to cache its verdict. Each pass changes the style back to grab and fires the observer again, until the stack overflows. An unchanged base update should allow the first override to settle.
- evidence: read
- severity: medium
- size: function
- cause: a nested write can re-probe a value whose assignment is already in flight
- confidence: sure

## Truncated escaped image paths can stall fallback validation
- where: packages/cursor/src/cssTokens.ts:18 (scan)
- scenario: Paste an unterminated quoted CSS URL containing a filename with many CSS hexadecimal escapes into a custom glyph's fallback. The string matcher retries equivalent ways of splitting each escape when it cannot find the closing quote. Its work grows exponentially in the number of escapes, so baking can stall the UI instead of rejecting the malformed fallback promptly. The unquoted URL matcher shares the ambiguous escape.
- evidence: read
- severity: low
- size: function
- cause: overlapping escape alternatives under a repeated regexp group
- confidence: sure

## Unicode lowercase conversion accepts browser-invalid cursor keywords
- where: packages/cursor/src/cssTokens.ts:36 (identifier)
- scenario: Pass a fallback of -webKit-grab, with the Unicode Kelvin sign in place of the k. The identifier reader lowercases it to the allowlisted -webkit-grab and the baker emits the original spelling. CSS keyword matching folds only ASCII case, so the browser rejects the whole cursor value, including the baked image, where bakeCursor should throw a RangeError.
- evidence: read
- severity: low
- size: line
- cause: Unicode case folding used for ASCII-insensitive CSS names
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/fit.ts

<!-- done: 5 findings, files read: 7 -->
