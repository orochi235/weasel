## `image` and `texture` seed a `hatch` paint, so switching to them writes a kind the editor may have excluded
- where: packages/paint-kinds/src/paintKinds.ts:47 (BUILTINS `image` / `texture` entries, `seed`)
- scenario: `seed`'s contract (`paintKindEntry.ts`: "A paint of this kind seeded from a color") is broken for these two entries: each returns `seedTile('hatch', color)`. `PaintInput` seeds from the first entry of a family segment (`firstOf.get(kind)` then `entry.seed(...)`, `packages/ui/src/components/PaintInput/PaintInput.tsx:193`). With `kinds={['solid', 'image']}`, the Pattern segment's first entry is `image`, so clicking it writes `{ kind: 'hatch', … }`, a kind the caller left out of `kinds`. The segment then lights because `hatch` is also in `patternFamily`, so nothing on screen shows the mismatch. The same happens with `texture` alone. Expected: the editor gets a paint of the kind it asked for, or the entry says it cannot seed one (for example, an optional `seed` or a `null` return) so the editor offers nothing.
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKindEntry.ts, packages/ui/src/components/PaintInput/PaintInput.tsx
- size: design
- cause: placeholder seed of another kind
- confidence: sure

## `twoStopRamp` only recognizes exactly opaque white, so near-white seeds an invisible white-to-white gradient
- where: packages/paint-kinds/src/paintKinds.ts:105 (twoStopRamp)
- scenario: switching a solid `#fefefe` (or `rgb(254 254 254)`, or an `oklch(1 0 0)` that parses a hair below 1) to Linear gives stops `#fefefe → #ffffffff`, which looks flat. The check is `rgba[0] === 1 && rgba[1] === 1 && rgba[2] === 1`. It also ignores alpha, so `#ffffff00` gets an opaque black end. Expected: pick the contrasting end by luminance, or with a tolerance, so any very light color gets a black end.
- evidence: read
- severity: low
- size: line
- cause: exact float equality as a lightness test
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

<!-- done: 2 findings, files read: 13 -->
