## The documented bake cache limit cannot be imported from the cursor package
- where: packages/cursor/src/index.ts:3 (registry exports)
- scenario: A consumer imports `CURSOR_BAKE_CACHE_LIMIT` from `@weasel-js/cursor`, following the named constant in the guide's Baking table. The public entry point omits it, so the import fails even though `registry.ts` exports the constant internally.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing barrel export
- confidence: sure

## Editing an authored path in place leaves its old geometry in the paint
- where: packages/cursor/src/paint.ts:65 (drawn)
- scenario: A glyph author previews a typed mutable array of stroke records with `cursorPaintOps`, edits one record's `d` from `M 5 5 L 10 5` to `M 5 5 L 15 5`, and previews the glyph again. Those records structurally satisfy `CursorPath`. The weak cache returns the original path string and both the fit calculation and paint continue to use it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache keyed by record identity alone
- confidence: sure

## A fractional property-test run count increases iterations but keeps the ordinary seed
- where: packages/cursor/src/pbt.fixture.ts:12 (runs)
- scenario: Run cursor properties with `WEASEL_PBT_RUNS=1000.5`. The cursor fixture floors this to 1000 and raises a property's run count, while `scripts/vitest-pbt-seed.setup.ts` treats the same value as an ordinary run and pins the seed. Repeating that deep run replays the same cases instead of exploring fresh seeds.
- evidence: read
- severity: low
- fix: packages/cursor/src/pbt.fixture.test.ts
- size: line
- cause: run count and seed setup use different environment validation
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
