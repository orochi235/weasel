## A gradient seeded from a near-white color ramps to white and is all but invisible
- where: packages/paint-kinds/src/paintKinds.ts:105 (twoStopRamp)
- scenario: switching a solid of `#fafafa` (or `#f5f5f5`, `ivory`, any light tint) to Linear/Radial/Conic seeds the ramp `#fafafa → #ffffffff`; the "contrasting end" the doc promises is only picked when every channel is exactly 1, so every light color short of pure white gets a ramp with no visible change. The end should be chosen by lightness (e.g. luminance above ~0.8 → black), not by exact equality with white.
- evidence: read
- severity: low
- size: line
- cause: exact-equality test standing in for a lightness threshold
- confidence: sure

## Files read
packages/paint-kinds/src/icons.gen.ts
packages/paint-kinds/src/icons.table.ts
packages/paint-kinds/src/index.ts
packages/paint-kinds/src/mesh.ts
packages/paint-kinds/src/meshKind.ts
packages/paint-kinds/src/meshKindLazy.ts
packages/paint-kinds/src/paintKindEntry.ts
packages/paint-kinds/src/paintKinds.ts
packages/paint-kinds/src/react.ts
packages/paint-kinds/src/svgNative.ts
packages/paint-kinds/src/test-seams.ts
packages/paint-kinds/src/tileSvg.ts
packages/paint-kinds/src/usePaintKinds.ts

<!-- done: 1 findings, files read: 13 -->
