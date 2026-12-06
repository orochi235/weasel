## Adding dependencies to a previously untracked layer leaves old tile pixels in use
- where: packages/core/src/core/layers/tileHost.ts:111 (layerFrame)
- scenario: A layer without deps bakes a red backdrop. The application replaces the same layer ID with a blue backdrop and a deps callback. The first defined deps list gets stored without dirtying anything, so the red tiles remain fresh indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency comparison ignores transitions involving undefined
- confidence: sure

## Live edits can erase unrelated regions when a stale ancestor supplies several quads
- where: packages/core/src/core/layers/tileHost.ts:141 (layerFrame)
- scenario: At a new zoom, a dirty coarse tile stands in for several missing screen tiles while clean fine tiles already cover other parts of that ancestor. The host counts the ancestor as one edited tile, skips every quad sourcing it, and draws live across its entire world box. The clip spills onto clean fine tiles and can blend translucent content twice. Conversely, if the dirty tile is a fading exact or finer tile, the clean fallback underneath remains visible through transparent parts of the live draw. The replacement needs to follow the affected destination coverage and remove fallback contributions in that coverage.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draw-through regions and exclusions use payload keys instead of destination coverage
- confidence: sure

## A partial bake keeps requesting frames after zoom switches the layer to live drawing
- where: packages/core/src/core/layers/tileHost.ts:134 (layerFrame)
- scenario: Start a costly tile that takes several frames, then zoom past maxLevel before it finishes. The pyramid returns live without calling the bake callback. The partial bake keeps its scratch target and inFlight stays true, so useCanvasPaint requests a redraw every frame even after the camera stops.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live fallback neither cancels the pending bake nor suppresses its redraw request
- confidence: sure

## Adding a tiled layer can leave the shared texture cache over budget indefinitely
- where: packages/core/src/core/layers/tileHost.ts:89 (createTileHost)
- scenario: Fill the sole tiled layer's cache, then add a second layer after it in paint order. The first trims under its old full allowance because the second is registered later in layerFrame. When the second finishes its bakes or fades, there is no check in endFrame that the first now fits its smaller allowance. With fadeMs 0 and a second layer whose working set finishes in that frame, the canvas can go idle with both caches together exceeding the advertised cap.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: design
- cause: per-layer allowance changes after earlier layers have trimmed
- confidence: sure

## A restarted bake is still treated as carrying pre-edit pixels
- where: packages/core/src/core/layers/tileHost.ts:117 (layerFrame)
- scenario: Damage a tile while its first bake is in progress. The host dirties the pyramid's pending record and cancels the actual bake. The next bake starts from scratch using the edited content, but the pyramid applies the canceled job's dirty stamp to its result. A costly tile can finish, wait, and then take several more frames to bake the same content again.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileSplit.ts, packages/tiles/src/pyramid.ts
- size: design
- cause: canceling a partial bake leaves the pyramid tracking its dirty result
- confidence: sure

## Tile memory stats include scratch released before the frame ends
- where: packages/core/src/core/layers/tileHost.ts:173 (endFrame)
- scenario: A frame does a whole bake and leaves shared scratch. The following frame uses only cached tiles. endFrame samples bytes before idle deletes that scratch. If the canvas stops redrawing, stats keeps reporting the released allocation indefinitely.
- evidence: read
- severity: low
- fix:
- size: line
- cause: memory is sampled before scratch cleanup
- confidence: sure

## Replacing a scene's damage source can preserve the previous scene's pixels
- where: packages/core/src/core/layers/tileHost.ts:102 (pyramidFor)
- scenario: Switch a mounted SceneCanvas to another scene with the same tiled layer IDs, tile size, and bounds but different artwork. useSceneSlotLayers creates new damage sources, whose initial read can return no edits, and the generated scene layers use no deps. The host overwrites its options without invalidating its textures, so the previous scene's tiles can remain visible until another edit or eviction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache reuse crosses damage-source identity changes
- confidence: sure

## Sharing a damage feed across layers loses invalidations after the first reader
- where: packages/core/src/core/layers/tileHost.ts:114 (layerFrame)
- scenario: Two consumer layers draw different passes of the same editable shapes and use the same TileDamage object, whose since method drains its queue as documented. When a shape moves, the first tiled layer consumes the boxes. The second sees an empty list, so its tiles still show the old shape.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tiles.ts
- size: design
- cause: destructive reads are taken per layer from a source with one cursor
- confidence: sure

## Partial bake attempts inflate the completed-tile count
- where: packages/core/src/core/layers/tileHost.ts:132 (layerFrame)
- scenario: A dense tile draws one part and returns null for several frames before producing any texture. TilePyramid increments frame.baked for each callback even when it returns null, and can count other attempted keys that yield without work. The host reports those attempts as tiles baked even while it holds zero new textures.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the attempt budget counter is exposed as a completion counter
- confidence: sure

## A failed split-bake finish can strand an owned GPU scratch target
- where: packages/core/src/core/layers/tileSplit.ts:139 (createTileBakes)
- scenario: The final part succeeds, but the renderer throws while allocating or resolving the output texture in finish. The renderer calls cancel only after keep succeeds, and the split baker already dropped its handle. Later dispose and idle cannot free that owned scratch, and repeated failures can retain more targets until renderer teardown.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/bakeTile.ts
- size: function
- cause: finishing has no exception cleanup for the owned target
- confidence: sure

## Small tile sizes send empty regions through the partial-bake draw path
- where: packages/core/src/core/layers/tileSplit.ts:116 (createTileBakes)
- scenario: With tilePx 2 the padded tile is 4 texels across. Once the estimate for a one-texel part exceeds the time left, the minimum-size test still splits it because 1 exceeds 4/16. Integer midpoints then produce zero-width or zero-height parts. The layer callback receives empty dimensions and timing divides by zero, poisoning the estimate for subsequent work.
- evidence: read
- severity: low
- fix:
- size: line
- cause: subdivision ignores the minimum representable integer extent
- confidence: sure

## Files read

packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 11 findings, files read: 5 -->
