## Valid typed CSS arithmetic is refused in cursor fallbacks
- where: packages/cursor/src/cssMath.ts:101 (product)
- scenario: A caller supplies `url(cursor.png) calc(1px * 2px / 1px / 1px) 2, auto` as the fallback. CSS typed arithmetic cancels the length units and produces the numeric hotspot 2. The parser rejects the intermediate length-squared product and baking throws.
- evidence: read
- severity: low
- fix: packages/cursor/src/cssMath.ts
- size: design
- cause: intermediate values limited to single CSS dimensions
- confidence: sure

## An upright custom cursor can clip an ordinary stroke at the viewBox edge
- where: packages/cursor/src/bake.ts:138 (bakeFrame)
- scenario: Bake an authored 24-unit cursor with a centered hotspot and a 2-unit stroke `M 1 6 L 1 18`. At size 24 the stroke and halo reach x = -1.3, but padding ignores paint overflow for glyphs without a measuring radius. The SVG clips the left halo even though the bake size option describes padding for it.
- evidence: read
- severity: medium
- fix: packages/cursor/src/bake.ts
- size: function
- cause: paint bounds measured only for upweighted strokes
- confidence: sure

## A valid elliptical arc works upright but throws when its bounds are queried
- where: packages/cursor/src/types.ts:98 (walkArc)
- scenario: Author an ink glyph with box 24, hotspot [12, 12], and path `M 12 8 A 6 4 0 1 0 12 16 A 6 4 0 1 0 12 8 Z`. An upright bake draws it, but `haloFitsInBox` and `rotationFitsInBox` throw even though the documented absolute A command supports the path and its halo fits.
- evidence: read
- severity: medium
- fix: packages/cursor/src/types.ts
- size: design
- cause: bounds walker handles circular arcs only
- confidence: sure

## Editing a custom glyph can leave its rotation check stale
- where: packages/cursor/src/bake.ts:83 (rotationStep)
- scenario: A live glyph editor keeps a mutable path array on a CursorGlyph and previews rotation with bakeCursor. After baking a centered silhouette once, it replaces the array entry with a silhouette out in the viewBox corner and bakes the same object again. The new path is emitted but the cached turnability result still permits rotation, so the new outline gets clipped instead of the bake throwing.
- evidence: read
- severity: medium
- fix: packages/cursor/src/bake.ts
- size: function
- cause: bounds result cached by glyph identity without invalidation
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

<!-- done: 4 findings, files read: 16 -->
