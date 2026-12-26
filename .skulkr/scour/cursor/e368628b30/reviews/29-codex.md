## A replacement element inherits the old element's CSS acceptance verdict
- where: packages/cursor/src/cursorSink.ts:170 (takes)
- scenario: A host first supplies its own style adapter that rejects a custom cursor value, then replaces it with a DOM element that accepts the same value. The sink continues showing the fallback because it reuses the first adapter's negative verdict. In the opposite direction, a cached positive verdict can suppress a painted base even though the replacement refuses the CSS override.
- evidence: read
- severity: medium
- fix: packages/cursor/src/cursorSink.ts
- size: function
- cause: verdict cache keyed by CSS string alone
- confidence: sure

## A CSS override can erase a newer painted-state override
- where: packages/cursor/src/cursorSink.ts:69 (clearOverride)
- scenario: With no sink base, set a painted base on the state, then let the sink show a CSS override. Another owner calls `state.setOverride('none')` to keep the painted base hidden. When the sink clears its override, it restores its earlier null and the ring reappears. The sink's contract preserves an override written by other code in the meantime, including one using the same sentinel.
- evidence: read
- severity: medium
- fix: packages/cursor/src/paintedCursorState.ts
- size: design
- cause: ownership inferred from equality of the shared sentinel
- confidence: sure

## CSS clamp with a single open bound is rejected as a fallback hotspot
- where: packages/cursor/src/cssMath.ts:73 (mathFunction)
- scenario: Bake a fallback such as `url(cursor.png) clamp(0, 5, none) 4, crosshair`. CSS lets `none` omit the upper bound, leaving a numeric hotspot of 5. The parser treats the bound as an unknown operand and rejects the fallback. The same failure applies to a clamp with an open bound in an image-set resolution.
- evidence: read
- severity: low
- fix: packages/cursor/src/cssMath.ts
- size: function
- cause: clamp parsed as three mandatory numeric expressions
- confidence: sure

## Custom-property hotspots fail before CSS can resolve them
- where: packages/cursor/src/cssMath.ts:147 (readCssValue)
- scenario: A themed surface sets `--hot-x: 6` and supplies `url(cursor.png) calc(var(--hot-x) + 2) 4, crosshair` as a fallback. CSS substitutes the custom property and gets a numeric hotspot of 8. Baking throws because the parser requires every math operand to have a statically recognized type.
- evidence: read
- severity: low
- fix: packages/cursor/src/fallback.ts, packages/cursor/src/cssMath.ts
- size: design
- cause: no deferred validation for CSS substitution functions
- confidence: sure

## The painted draw operations retain arcs the baked cursor removes
- where: packages/cursor/src/paint.ts:69 (cursorPaintOps)
- scenario: A host uses the exported paint operations to draw a custom stroked glyph with Canvas Path2D, and an arc's endpoint equals its start, for example after the host snaps two points to the same grid point. For `M 12 12 A 3 3 0 0 1 12 12`, Chromium's round cap draws a dot. Baking the same glyph strips the arc and shows no dot, matching the geometry the fit guards measure.
- evidence: read
- severity: low
- fix: packages/cursor/src/bake.ts
- size: function
- cause: coincident-arc normalization runs only in SVG serialization
- confidence: likely

## Clearing an override can leave its native cursor visible when the rest value is refused
- where: packages/cursor/src/cursorSink.ts:195 (write)
- scenario: A caller supplies `url(cursor.svg)` as the rest value, omitting the browser-required keyword. The sink then shows a valid `grabbing` override. Clearing that override reassigns the invalid rest value, which the browser ignores, leaving `grabbing` in effect until another valid cursor is written. Clearing should remove the old override even if the rest value cannot be applied.
- evidence: read
- severity: medium
- fix: packages/cursor/src/cursorSink.ts
- size: function
- cause: rest bypasses the CSS acceptance check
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

<!-- done: 6 findings, files read: 16 -->
