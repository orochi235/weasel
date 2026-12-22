# core.canvas.nodeShapes_1

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Option propagation and defaults across public painting and picking entry points

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 2 | 2 |

## NS1-001 — Derived paths assembled from parts ignore animated vertex colors

**Location** `packages/core/src/canvas/nodeShapes/derivedPainter.ts:107`  
**Severity** Medium

**Behavior** A valid animated vertex-color override has no effect on a derived path returned by `pathFromParts`. This also happens with a single part that inherits the node’s stroke, where the override can match every anchor of the emitted path.

**Evidence** Both the live scene slot and the headless scene walk supply `NodePaintCtx.vertexColors` through `withPaintOverrides`. The parts branch at lines 107–111 returns after applying only the inherited stroke’s trim. The plain-path branch at line 115 calls `withAnimatedVertexColors`, so the same override works when the derivation returns the part’s path directly.

## NS1-002 — Marker-only derived parts are selectable along an invisible line

**Location** `packages/core/src/canvas/nodeShapes/derivedPainter.ts:167`  
**Severity** Medium

**Behavior** A derived part with an end marker and no stroke paint can be picked in the middle of a long segment, even with zero extra pick tolerance and the visible marker far from the pointer.

**Evidence** `shapeCoversPoint` routes paths assembled from parts through `partsCover`. That function sends the marker’s reach to `inkCovers` but omits the resolved stroke. `inkCovers` needs `ink.stroke` to use its marker-only hit check. Without it, the function applies the marker’s reach along the entire outline. The ordinary derived-path ink branch supplies the stroke at lines 127–131.

## Files read

- `packages/core/src/canvas/nodeShapes/groupBoxPainter.ts`
- `packages/core/src/canvas/nodeShapes/derivedPainter.ts`
- `packages/core/src/canvas/nodeShapes/imagePainter.ts`
- `packages/core/src/canvas/nodeShapes/nodePaint.ts`
- `packages/core/src/canvas/nodeShapes/pathPainter.ts`
- `packages/core/src/canvas/nodeShapes/memo.ts`

<!-- done: 2 findings, files read: 6 -->
