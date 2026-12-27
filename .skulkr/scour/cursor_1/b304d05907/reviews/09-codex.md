## Escaped percent units pass as real percentages in fallback math
- where: packages/cursor/src/cssTokens.ts:61 (scan)
- scenario: Pass the fallback CSS `url(cursor.svg) calc(50\25 / 25\25 ) 0, auto` to `bakeCursor`. The escaped percent signs produce dimension tokens with a unit named "%", whereas literal percent signs produce percentage tokens in CSS. The scanner merges both into the same representation, so the math checker cancels them to a number and the baker emits a cursor declaration CSS rejects.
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

