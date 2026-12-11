# Findings: paint-kinds

## `image` and `texture` seed a `hatch` paint, so a kind bar limited to them writes a kind the consumer excluded
- where: packages/paint-kinds/src/paintKinds.ts:44 (BUILTINS `image` / `texture` entries, `seed`)
- scenario: `<PaintInput kinds={['solid', 'image']} />`. The pattern family's segment is represented by its first allowed member, `image` (`firstOfSegment` in PaintInput). Clicking "Pattern" on a solid falls through `withPaintKind` (not a gradient) to `entry.seed(color)` (packages/ui/src/components/PaintInput/PaintInput.tsx:194), which returns `seedTile('hatch', color)`. The field now holds a `hatch` paint that the `kinds` list forbids. `PaintKindEntry.seed` promises "a paint of this kind". It should return a paint of the entry's own kind, or the kind should declare itself unseedable so the editor skips it.
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKinds.ts, packages/paint-kinds/src/paintKindEntry.ts, packages/ui/src/components/PaintInput/PaintInput.tsx
- size: function
- cause: seed contract broken for unseedable kinds
- confidence: likely

## The lazy `mesh-gradient` kind joins the list wherever its first lookup happens, so "built-ins first" doesn't hold and kind-bar order shifts at runtime
- where: packages/paint-kinds/src/paintKinds.ts:198 (`listPaintKinds` / `allKinds`), with `LAZY_BUILTINS` at :118
- scenario: An app calls `registerPaintKind(noiseKind)` at startup. `listPaintKinds()` ends `[..., 'noise']`, with no mesh. When the first mesh paint is looked up, the loader registers `mesh-gradient` at the end: `[..., 'noise', 'mesh-gradient']`. A built-in now sits after a consumer kind, against the doc's "built-ins first". If `@weasel-js/paint-kinds/mesh` had been imported before the consumer's registration instead, the order would be reversed. Either way, a mounted kind bar reorders its segments when the first mesh paint appears. The reflectable orders keys by first push, and nothing reserves mesh's place.
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKinds.ts
- size: function
- cause: lazy built-in has no reserved slot in registration order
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
