## Escaped percent units pass fallback math validation
- where: packages/cursor/src/cssTokens.ts:61 (scan)
- scenario: Pass `String.raw` with the fallback text `url(cursor.png) calc(10\25 / 5%) 4, crosshair` to `bakeCursor`. CSS tokenizes the escaped percent as the name of a dimension unit and rejects the unknown unit. The reader folds that dimension and a literal percentage into the same token, so the quotient passes as a number and the baker emits a cursor declaration that CSS rejects. The bake should reject the fallback.
- evidence: read
- severity: low
- fix: packages/cursor/src/cssMath.ts
- size: function
- cause: percentage and dimension tokens conflated
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/fit.ts

<!-- done: 1 findings, files read: 7 -->
