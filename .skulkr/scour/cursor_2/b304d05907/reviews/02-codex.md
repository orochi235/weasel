## Reusing an edited path object keeps drawing its previous geometry
- where: packages/cursor/src/paint.ts:65 (drawn)
- scenario: An authored-glyph preview uses a mutable, typechecked path record such as `{ role: 'stroke' as const, width: 2, d: 'M 6 6 L 18 18' }`. After the first preview, change that record's `d` to `'M 6 18 L 18 6'` and bake the same glyph again. The baker validates the new string, but the paint ops still return the old diagonal because the path object is the same. The preview should show the current valid path.
- evidence: read
- severity: medium
- fix: packages/cursor/src/bake.ts
- size: function
- cause: geometry cache keyed only by path object identity
- confidence: sure

## Form-feed whitespace reaches the painted path unnormalized
- where: packages/cursor/src/path.ts:84 (drawnCursorPath)
- scenario: An authored stroke with `d: 'M 6 6 L 18 6\fL 18 18'` passes the cursor reader and is measured as two segments. The baker converts the form feed to a space, but the shared paint ops emit it verbatim. A Canvas 2D consumer using `new Path2D(op.d)` can stop at the form feed under SVG path whitespace rules, leaving out the second leg instead of drawing the same shape as the baker.
- evidence: read
- severity: low
- fix: packages/cursor/src/paint.ts
- size: line
- cause: path whitespace normalized only during SVG serialization
- confidence: likely

## A below-baseline property run count disables reproducible seeding
- where: packages/cursor/src/pbt.fixture.ts:11 (runs)
- scenario: Set `WEASEL_PBT_RUNS=1` and run cursor's resolver property tests. Each property still uses its ordinary baseline of 300 runs because the override is ignored, but the seed setup sees a positive safe integer and skips the fixed seed. Repeating the same baseline run can explore a different sample, although the seed setup promises ignored counts keep the seed.
- evidence: read
- severity: low
- fix: scripts/vitest-pbt-seed.setup.ts
- size: function
- cause: seed selection and run-count selection use different thresholds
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

<!-- done: 3 findings, files read: 10 -->
