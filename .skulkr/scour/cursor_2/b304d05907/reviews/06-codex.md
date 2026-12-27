## Painting an edited path reuses its old geometry
- where: packages/cursor/src/paint.ts:65 (drawn)
- scenario: Bake a custom glyph containing a mutable path record created as `{ role: 'ink' as const, d: 'M 4 4 L 8 4 L 8 8 Z' }`, change that record's `d` to `'M 4 4 L 20 4 L 20 8 Z'`, and bake it again. The second bake validates the new string but measures and emits the old triangle because the paint cache keys on the record. The caller's mutable record is assignable to the readonly path interface, and the SVG should reflect the current geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: geometry cached by path identity alone
- confidence: sure

## The paint ops pass form feeds through to the Path2D painter
- where: packages/cursor/src/path.ts:84 (drawnCursorPath)
- scenario: Use the path in the form-feed case in packages/cursor/src/bake.test.ts, `'M 6 6\fL 12 12 A 3\f3 0 0 1 15 15'`, with the Path2D painting workflow described by CursorGlyph. The tokenizer accepts the form feeds and the baker replaces them with spaces. The paint op returns the original string, and native SVG path parsing in Path2D does not treat a form feed as whitespace, so the line and arc after the move are lost.
- evidence: read
- severity: low
- fix: packages/cursor/src/paint.ts
- size: line
- cause: accepted whitespace normalized only when baking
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

<!-- done: 2 findings, files read: 10 -->
