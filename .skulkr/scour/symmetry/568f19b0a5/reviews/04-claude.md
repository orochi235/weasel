# symmetry — blind review findings

## reachFrom multiplies nested groups' copy lists, so a wallpaper nested in a wallpaper inside the active group builds ~16.8M affines on every guide draw and handle hit test
- where: packages/symmetry/src/frames.ts:70 (reachFrom)
- scenario: active mirror group → child wallpaper group W1 (4096 copies at its cap) → child wallpaper group W2 (4096 copies) → a shape. `walk` passes W2's children `copies.flatMap((m) => [m, ...own.map((k) => multiply(m, k))])`, i.e. 4097 × 4097 ≈ 16.8M affines, then transforms 4 corners per descendant through each. `createSymmetry`'s guide source calls `reachFrom` from `current()`, which both `draw` and `hitTest` call, so every redraw and every pointer hover over the canvas does this work, and the UI hangs. The live renderer has to cap nested copies anyway, and the reach the knob needs is only a bound: the walk should stop composing past a cap (or bound each nested level by its own copies' reach of its contents, which is additive: reach of a copy ≤ |copy translation offset| + inner reach) rather than enumerate the product.
- evidence: read
- severity: low
- fix: packages/symmetry/src/frames.ts
- size: function
- cause: unbounded product of nested copy lists
- confidence: likely

## Files read
packages/symmetry/src/bake.ts
packages/symmetry/src/controller.ts
packages/symmetry/src/frames.ts
packages/symmetry/src/group.ts
packages/symmetry/src/guide.ts
packages/symmetry/src/handleDrag.ts
packages/symmetry/src/index.ts
packages/symmetry/src/kinds.ts
packages/symmetry/src/pbt.fixture.ts
packages/symmetry/src/settings.ts
packages/symmetry/src/wallpaper.ts

<!-- done: 1 findings, files read: 11 -->
