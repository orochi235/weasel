# core.core.layers_1

**Frozen SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Defensive correctness across live rendering, tiled rendering, and layer wrappers.

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 4 | 4 |

## LAYERS-001 — Tiling changes blends that depend on earlier layers

**Location** `packages/core/src/core/layers/render.ts:289`  
**Severity** Medium

**Behavior** A world-space layer that uses a `destination-out` group can erase pixels from an earlier layer when drawn live. With tiling enabled, those pixels remain visible.

**Evidence** `drawTiledLayer` falls back to live rendering for layer-level `effects`, then passes the raw `layer.draw` output to the tile host. A nested `destination-out` group therefore blends against the tile buffer, which has no pixels from earlier canvas layers. The finished tile is drawn as an image in the main frame. The renderer’s retained-layer path already declines this substitution when `readsBackdrop(cmd.children)` is true.

## LAYERS-002 — An empty mask leaves earlier layers visible

**Location** `packages/core/src/core/layers/render.ts:240`  
**Severity** Medium

**Behavior** When the last shape in a visible `LayerGroup` using `destination-in` is removed, the earlier layers become fully visible. A transparent mask should clear them.

**Evidence** `drawLayers` skips empty command arrays before checking group membership, so an all-empty mask never starts a run and `wrapGroup` never emits its composite. The renderer’s `effectsWindow` explicitly uses the full target window for operators that affect uncovered pixels. Its group path clears the source buffer and composites it even when there are no children.

## LAYERS-003 — Nested gates can display tiles after the inner gate closes

**Location** `packages/core/src/core/layers/gateLayer.ts:32`  
**Severity** Medium

**Behavior** If two gates wrap a tiled layer and both start open, closing the inner gate can leave the layer’s baked pixels visible while its hit test rejects input.

**Evidence** The outer gate reads `layer.tiles` at construction and captures the options returned by the inner gate. Its getter then consults only the outer predicate. For a layer without `deps` or a damage source, `TileHost.layerFrame` can keep serving its existing tiles without calling either gated `draw`. The nested hit-test wrappers still consult both predicates.

## LAYERS-004 — A throwing tiled gate can abort the whole canvas paint

**Location** `packages/core/src/core/layers/gateLayer.ts:33`  
**Severity** Medium

**Behavior** If a visibility predicate throws, an untiled gated layer is skipped and the rest of the frame paints. Adding tile options to the same layer can prevent the frame from reaching the renderer.

**Evidence** The tiled gate evaluates `visible()` in its `tiles` getter. `drawLayers` reads that getter through `tiledHere` at `render.ts:238`, before entering either draw path’s error handler. The canvas also reads tile options in `frameTileHost` before calling `drawLayers`. The untiled gate evaluates the predicate inside the guarded command-building path at `render.ts:329–335`.

## Files read

- `packages/core/src/core/layers/dims.ts`
- `packages/core/src/core/layers/redrawSource.ts`
- `packages/core/src/core/layers/layerVisibility.ts`
- `packages/core/src/core/layers/layerGroup.ts`
- `packages/core/src/core/layers/render.ts`
- `packages/core/src/core/layers/children.ts`
- `packages/core/src/core/layers/backgroundFill.ts`
- `packages/core/src/core/layers/gateLayer.ts`

<!-- done: 4 findings, files read: 8 -->
