## The documented bake-cache limit is unavailable from the package root
- where: packages/cursor/src/index.ts:3 (registry exports)
- scenario: A consumer uses the cursor reference's named `CURSOR_BAKE_CACHE_LIMIT` to inspect the documented bound for `cursorFor`. Importing it from `@weasel-js/cursor` fails because the barrel omits the constant, even though it exports the other cursor limit.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: documented constant omitted from the public barrel
- confidence: sure

## Reusing an authored path object can bake its previous geometry
- where: packages/cursor/src/paint.ts:65 (drawn)
- scenario: A glyph editor keeps a mutable `{ role: 'stroke' as const, width: 1.6, d: 'M 6 6 L 18 6' }` in a `CursorGlyph`, previews it with `bakeCursor`, then sets that path object's `d` to `'M 6 6 L 6 18'` and previews again. Both calls typecheck. The second bake validates the new vertical line but measures and draws the cached horizontal line. `cursorPaintOps` also returns the old geometry.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: path cache keys by object identity without checking the path string
- confidence: sure

## Mark placement can erase a nearly full circular arc
- where: packages/cursor/src/mark.ts:29 (placeCursorPath)
- scenario: An authored progress mark uses `M 5 1 A 4 4 0 1 1 4.998 1` for an almost complete ring. Placing its 10-unit mark in the crosshair's 10-unit slot translates both endpoint x coordinates to 17.6 after rounding, with equal y coordinates too. The paint pass then omits the arc, so the whole ring disappears even though the mark contains almost a full circle.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: coordinate rounding collapses distinct endpoints of major arcs
- confidence: sure

## Paint ops pass form feeds through to SVG path consumers
- where: packages/cursor/src/path.ts:84 (drawnCursorPath)
- scenario: A caller uses the documented Path2D workflow with the same authored stroke covered by bake.test.ts, `M 6 6\fL 12 12 A 3\f3 0 0 1 15 15`, where each escape stands for a form feed. The bake replaces those characters with spaces, but `cursorPaintOps` returns the original data for `new Path2D(op.d)`. Form feed is outside SVG path whitespace, so an SVG parser can stop at the first one and leave only a move, while the baked cursor has both segments.
- evidence: read
- severity: low
- fix: packages/cursor/src/paint.ts
- size: line
- cause: whitespace normalized by the SVG serializer only
- confidence: likely

## Files read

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

<!-- done: 4 findings, files read: 10 -->
