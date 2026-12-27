## Reusing a custom path record after editing its geometry draws the previous path
- where: packages/cursor/src/paint.ts:65 (drawn)
- scenario: A custom cursor preview keeps a writable path record `{ role: 'stroke' as const, width: 2, d: 'M 4 4 L 12 4' }` in a glyph and calls `bakeCursor`. The caller changes the record's `d` to `M 4 4 L 4 12` and bakes again. Both calls typecheck. The baker validates the new vertical segment, but the shared paint code returns the cached horizontal segment, so the new image still draws the old geometry.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: path memoization keys on record identity without checking its data
- confidence: sure

## Scaling a custom mark can erase a nearly complete circular arc
- where: packages/cursor/src/mark.ts:37 (placed)
- scenario: A custom ring mark authored in a 24-unit box uses `M 12 4 A 8 8 0 1 1 12.01 4` as a stroke. Put it in a slot centered at (12, 12) with size 6 and bake the marked glyph. The scaled endpoints (12, 10) and (12.0025, 10) serialize to the same point, so the shared draw pass omits the arc. The nearly complete ring should still be visible with a radius of 2 glyph units.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: coordinate rounding collapses distinct arc endpoints during composition
- confidence: sure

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

<!-- done: 2 findings, files read: 10 -->
