## mesh `toSvg` throws on a mesh with missing lists that `colorOf` and `stopsOf` were written to tolerate
- where: packages/paint-kinds/src/meshKind.ts:30 (meshGradientKind.toSvg)
- scenario: a `mesh-gradient` paint read from a document with `patches` absent, or a patch lacking `points`/`colors` (the case `drawnPatches` exists for, line 33). `colorOf` and `stopsOf` filter it through `drawnPatches` and answer; `toSvg` hands the raw paint to `meshGradientXml`, which runs `mesh.patches.map(...)` and `patch.points.map(...)` (packages/renderer/src/meshPaint/meshPaint.ts:319-320) → TypeError. `@weasel-js/svg`'s `paintServerXml` calls `toSvg` unguarded (packages/svg/src/paintServers.ts:136), so exporting the whole document throws instead of writing the drawable patches. Should pass `{ ...asMesh(fill), patches: drawnPatches(asMesh(fill)) }` the way `stopsOf` does.
- evidence: read
- severity: medium
- fix: packages/paint-kinds/src/meshKind.ts
- size: line
- cause: tolerance applied to two of three slots
- confidence: sure

## gradient `colorOf` names the wrong stop when the lowest offset is shared and above 0
- where: packages/paint-kinds/src/paintKinds.ts:98 (firstStop)
- scenario: stops `[{offset: 0.5, color: red}, {offset: 0.5, color: blue}, {offset: 1, color: green}]` (a hard split dragged off 0). The renderer paints everything before 0.5 with the first stop after a stable sort, red (`sampleResolvedStops` returns `first.rgba` for `t < first.offset`, packages/paint/src/gradient.ts:55). `firstStop` uses `<=` and keeps the last-written tie, so `colorOf` returns blue. The SVG export's fallback color (`paintFallback`) and fallback swatches show blue for a gradient that starts red. The `<=` is right only when the shared offset is exactly 0 or lower; for an offset above 0 the first-written tie is what's painted at the start.
- evidence: read
- severity: low
- size: line
- cause: tie rule correct only for ties at offset ≤ 0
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
