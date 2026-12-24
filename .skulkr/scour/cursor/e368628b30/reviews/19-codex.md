## A painted cursor disappears when a native override clears under a stationary pointer

- where: packages/cursor/src/paintedCursorState.ts:86 (createPaintedCursorState)
- scenario: Show a painted brush at a known pointer position, set a CSS override during an action, and clear that override when the action ends without pointer movement. The store discards the position when the CSS override arrives. Clearing it restores the painted base and the sink hides the native cursor, but current() returns null until the pointer moves again. The restored brush should appear at the pointer as soon as the override clears.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a change of visible tier invalidates the only pointer sample
- confidence: sure

## Fallback resolution math can invalidate the entire baked cursor declaration

- where: packages/cursor/src/fallback.ts:64 (fallbackKeyword)
- scenario: Pass an image fallback with a mistyped scale expression such as `image-set("backup.png" calc(1x + 2)), crosshair`. The math scan accepts the addition because it saw a resolution dimension somewhere, although adding a number to a resolution is invalid CSS. bakeCursor returns a declaration the browser can discard in full, including the primary glyph, instead of throwing the documented RangeError.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: token shape substitutes for dimensional validation
- confidence: sure

## The sink clears an old target's base even if it only owned an override there

- where: packages/cursor/src/cursorSink.ts:95 (writePainted)
- scenario: Give painted state A its own brush base, temporarily apply a CSS override through a sink that has never called setBase, then retarget the sink to B and call setBase for B. A loses its brush base. The sink should clean up only the override it wrote to A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup uses incoming ownership for the outgoing target
- confidence: sure

## Calculated hotspot coordinates are rejected in fallback cursor images

- where: packages/cursor/src/fallback.ts:106 (fallbackKeyword)
- scenario: Pass `url("backup.cur") calc(2 + 2) 5, pointer` as a baked glyph's fallback. The hotspot accepts two CSS numbers and the first expression computes to 4, but the parser consumes only literal number tokens and throws when it expects the image's comma. Writing the same coordinates as `4 5` succeeds.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hotspot parsing handles only literal number tokens
- confidence: sure

## Fit checks throw for a centered elliptical arc that fits at every rotation

- where: packages/cursor/src/types.ts:119 (walk)
- scenario: Author a 24-unit cursor with hotspot [12, 12] and an ink ellipse made from `M 12 8 A 6 4 0 1 0 12 16 A 6 4 0 1 0 12 8 Z`. Its farthest paint is 7.3 units from the center, inside the inscribed radius of 12. The SVG bakes upright, but rotationFitsInBox and haloFitsInBox throw on the valid A commands, and bakeCursor refuses to rotate it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arc extrema support circles only
- confidence: sure

## Rotating a glyph can move its hotspot outside the baked image

- where: packages/cursor/src/bake.ts:143 (bakeCursor)
- scenario: Set a compact custom glyph inside a 24-unit box with hotspot [2, 2], for example a small offset symbol whose click target sits near the upper-left corner. A 45-degree turn passes the paint-only rotation check and moves the hotspot to approximately [12, -2.14]. Baking clamps it at y=0 and shifts the visible symbol relative to the pointer. cursorPaintMatrix puts the same rotated hotspot at the pointer. Include room for the rotated hotspot or reject a turn that cannot preserve it.
- evidence: read
- severity: low
- fix: packages/cursor/src/types.ts
- size: function
- cause: fit guards omit the hotspot and baking clamps its transformed position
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

<!-- done: 6 findings, files read: 13 -->
