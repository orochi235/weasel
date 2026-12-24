## Fallback validation accepts invalid image-set resolution expressions
- where: packages/cursor/src/fallback.ts:69 (fallbackKeyword)
- scenario: Pass `image-set(url(cursor.png) calc(1x + 1)), crosshair` as the fallback for a baked glyph. The scanner accepts it because it contains a resolution token and alternates operands and operators, but the sum mixes incompatible CSS types. The resulting cursor declaration is invalid, so the baked image is lost along with its fallback.
- evidence: read
- severity: medium
- fix: packages/cursor/src/fallback.ts
- size: design
- cause: syntax-only math validation
- confidence: sure

## Hotspots in valid CSS math are rejected
- where: packages/cursor/src/fallback.ts:106 (fallbackKeyword)
- scenario: Use `url(cursor.png) calc(2 + 3) 4, crosshair` as a fallback, with the x hotspot computed by CSS. A cursor hotspot accepts a CSS number, including a number-valued math function. The parser consumes only literal number tokens, so bakeCursor throws for this cursor.
- evidence: read
- severity: low
- fix: packages/cursor/src/fallback.ts
- size: function
- cause: literal-only hotspot parsing
- confidence: sure

## A padded bake can exceed the native cursor image cap
- where: packages/cursor/src/bake.ts:130 (bakeCursor)
- scenario: Bake a custom 256-unit brush glyph with a centered radius-125 circle, a stroke width of 3.4, and size 128. At its authored weight the halo fits exactly. At bake size the chrome-weight multiplier doubles the stroke, requiring two pixels of padding per side. The emitted 132px image exceeds the native cap and the browser substitutes the fallback instead of the bake rejecting it.
- evidence: read
- severity: low
- fix: packages/cursor/src/bake.ts
- size: line
- cause: cap checked before padding
- confidence: sure

## Acquiring the base after a target change clears slots on the old store
- where: packages/cursor/src/cursorSink.ts:95 (createCursorSink)
- scenario: An override-only sink writes to a painted store that already has an active tool base. Swap the target store, then use setBase as the first write to the new target. The sink sets ownsBase before handling the swap and clears the old store's base even though it only ever wrote its override there. The old surface loses its tool cursor.
- evidence: read
- severity: medium
- fix: packages/cursor/src/cursorSink.ts
- size: function
- cause: current ownership reused for previous target
- confidence: sure

## Rotation rejects a cursor drawn with an elliptical arc
- where: packages/cursor/src/types.ts:119 (walk)
- scenario: Author a 24-unit custom cursor centered at (12, 12) with `M 6 12 A 6 3 0 1 0 18 12 A 6 3 0 1 0 6 12 Z`. Upright baking works, and its halo fits inside the inscribed circle at every rotation. A quarter-turn bake throws solely because the arc radii differ, although the public glyph and bake options allow this geometry.
- evidence: read
- severity: low
- fix: packages/cursor/src/types.ts
- size: function
- cause: bounds walker handles only circular arcs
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

<!-- done: 5 findings, files read: 13 -->
