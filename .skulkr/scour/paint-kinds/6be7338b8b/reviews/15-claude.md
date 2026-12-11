## A lazy kind whose load landed while an override held its id never registers once the override is disposed
- where: packages/paint-kinds/src/paintKinds.ts:180 (getPaintKind), via registerPaintKindLoader at :167
- scenario: `getPaintKind('mesh-gradient')` (a `PaintInput` render, a frame) starts the built-in mesh import. Before it resolves, a consumer calls `registerPaintKind(myMesh)` for the same id. The import resolves; the renderer's `startLoad` sees `loader.has(id)` (paint-kinds' `KINDS.has`) true and returns without registering, but keeps `loader.started` as a resolved promise. The consumer then disposes its override (an effect cleanup, StrictMode's double-run). Now `KINDS` has no `mesh-gradient`; every later `getPaintKind` calls `warmPaintKinds([id])`, which calls `startLoad`, which returns the cached resolved `started` and never registers. Mesh paints draw nothing and every reader treats the kind as unknown for the rest of the session. It should load (or register the already-resolved entry) once the id is uncovered.
- evidence: read (paintKinds.ts getPaintKind/registerPaintKindLoader; renderer/src/paintKinds.ts startLoad lines 312-337, warmPaintKinds 353-367)
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: function
- cause: `started` cached after a skipped register
- confidence: likely

## Picking Image or Texture in a kind bar writes a hatch tile, so the choice never sticks
- where: packages/paint-kinds/src/paintKinds.ts:43-56 (BUILTINS `image` and `texture` seed)
- scenario: an editor switching a solid to `image` or `texture` calls the entry's `seed(color)`, per `PaintKindEntry.seed`'s contract "A paint of this kind seeded from a color". Both return `seedTile('hatch', color)`, a `kind: 'hatch'` paint, so `paintKindOf` of the result is the hatch entry and the kind bar's selection jumps to Hatch. The user picked Image and got Hatch. The entry should either return a paint of its own kind (an empty/placeholder image or texture), or the contract and the kind bar need a way to say a kind cannot be seeded (an optional `seed`) so an editor doesn't offer it as a switch target.
- evidence: read
- severity: low
- fix: packages/paint-kinds/src/paintKindEntry.ts
- size: design
- cause: seed returns another kind
- confidence: likely

## `seedTile('chunks')` gives a fully transparent background, which changes nothing the comment says it fixes
- where: packages/paint-kinds/src/paintKinds.ts:73-78 (seedTile)
- scenario: the comment says chunks "without a background … reads as loose specks on whatever sits beneath", and the seed sets `bg: '#00000000'`. `tileGeometry` draws that as a rect of alpha 0, so the seeded tile renders pixel-for-pixel the same as with no `bg`: still loose specks over whatever is beneath. Either the bg should be a visible ground (e.g. a contrast of `color`, as `twoStopRamp` does for gradients), or, if the point is only to make the bg field present for an editor, the comment misstates it.
- evidence: read (renderer/src/patterns/tileGeometry.ts:87-89)
- severity: low
- size: line
- cause: alpha-0 ground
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

<!-- done: 3 findings, files read: 13 -->
