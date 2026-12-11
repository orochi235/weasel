# Findings: paint-kinds

## Gradient seed ramps a near-white color to white, so the seeded gradient is invisible
- where: packages/paint-kinds/src/paintKinds.ts:110 (twoStopRamp)
- scenario: a user switches a solid `#fafafa` or `#ffff00` fill to Linear. `twoStopRamp` picks black only when the parsed color is exactly white, so the seed ramps `#fafafa → #ffffffff`. The gradient looks like a flat fill and gives no sign it is a gradient. It should pick the contrasting end by luminance, not by exact equality with white.
- evidence: read
- severity: low
- size: line
- cause: exact-white test instead of a luminance threshold
- confidence: sure

## getPaintKind starts a warm on every lookup of a kind whose draw half is registered but which has no paint-kinds entry
- where: packages/paint-kinds/src/paintKinds.ts:186 (getPaintKind)
- scenario: a consumer registers a kind with `@weasel-js/renderer`'s `registerPaintDrawKind` (or a renderer-only loader) and never calls `registerPaintKind`. `isPaintKindKnown(id)` is true because it reads the renderer's registry, so every `getPaintKind` / `paintKindOf` call for that paint (the SVG serializer, an editor's `usePaintKind` snapshot) runs `warmPaintKinds([id])`, which allocates promises and finds nothing to load. The check should ask whether a loader exists that would fill *this* registry, not whether the renderer knows the id.
- evidence: read (renderer/src/paintKinds.ts:340, 353)
- severity: low
- fix: packages/paint-kinds/src/paintKinds.ts, packages/renderer/src/paintKinds.ts
- size: function
- cause: the known-ness check reads the draw registry instead of the loader table
- confidence: likely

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

<!-- done: 2 findings, files read: 13 -->
