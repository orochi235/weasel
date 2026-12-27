## Reasserting a cursor from its style observer repeats the probe until the stack overflows
- where: packages/cursor/src/cursorSink.ts:182 (elementWriter.takes)
- scenario: A style-observing custom element reasserts its grab override when its inline cursor changes to grab, using the synchronous sink callback supported by this writer. The first probe writes grab, the observer calls setOverride with grab, and begin restores the prior cursor. The nested write sees no cached verdict and probes grab again, retriggering the observer on another actual change. The first use of the override can overflow the stack instead of settling on grab.
- evidence: read
- severity: medium
- size: design
- cause: a probe rolls back before a same-value reentrant write can reuse its verdict
- confidence: sure

## A malformed unquoted URL with repeated CSS escapes can stall fallback validation
- where: packages/cursor/src/cssTokens.ts:22 (scan)
- scenario: A caller passes a generated unquoted asset URL with several CSS-escaped characters and accidentally leaves an unescaped space in its filename. On failure the URL pattern retries each earlier hexadecimal escape as both a full escape and a short escape followed by ordinary characters. Those choices multiply across the filename, so rejecting a malformed fallback can stall the caller instead of promptly raising RangeError.
- evidence: read
- severity: medium
- size: function
- cause: ambiguous repeated URL escape alternatives
- confidence: sure

## Unicode case folding accepts identifiers that CSS does not recognize as cursor keywords
- where: packages/cursor/src/cssTokens.ts:29 (identifier)
- scenario: A fallback containing the copied identifier `-webKit-grab` with a Kelvin sign passes bakeFallback because JavaScript lowercases K to k. CSS keyword comparison folds ASCII case only, so the browser rejects the entire baked declaration. The validator should reject this spelling.
- evidence: read
- severity: low
- size: function
- cause: Unicode lowercasing of CSS identifiers
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/fit.ts

<!-- done: 3 findings, files read: 7 -->
