## tilePreviewSvg drops a chunks tile's own `bg`, so its preview shows no ground the renderer draws
- where: packages/paint-kinds/src/tileSvg.ts:42 (tilePreviewSvg)
- scenario: `tilePreviewSvg({ kind: 'chunks', color: '#000', bg: '#f4e0b0' })` → `tileGeometry` emits only the specks (it never reads `bg`), and the background rect comes only from the separate `background` argument, so the swatch shows black specks on transparent instead of on the tan ground the GL renderer fills. A caller has to know to repeat `spec.bg` as `background`; the one in-tree caller (`PatternPicker`) passes none. Fix: default `background` to `spec.kind === 'chunks' ? spec.bg : undefined`.
- evidence: read (tileGeometry.ts ignores `bg`; TilePatternSpec chunks carries `bg`)
- severity: low
- fix: packages/paint-kinds/src/tileSvg.ts
- size: line
- cause: spec field not read on the preview path
- confidence: sure

## A gradient kind's `stopsOf` hands back `undefined` for a stops-less paint, which `withPaintKind` then feeds to `fromStops`
- where: packages/paint-kinds/src/paintKinds.ts:85 (gradientKind stopsOf)
- scenario: `colorOf` on the same entry treats `stops` as possibly missing (`Partial<GradientPaint>`), but `stopsOf` returns `(paint as GradientPaint).stops` unguarded. `withPaintKind({ kind: 'linear-gradient' } as Paint, 'mesh-gradient')` (or to any registered non-built-in gradient kind) calls `to.fromStops(undefined)`, which throws or builds a malformed paint, where it should treat a missing list as empty. The two slots answer "may stops be absent" two ways. Real reach is low: only hand-written or partially deserialized paints lack `stops`.
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKinds.ts
- size: line
- cause: missing `?? []` guard, inconsistent with colorOf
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
