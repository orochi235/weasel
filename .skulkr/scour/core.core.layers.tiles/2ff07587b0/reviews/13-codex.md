## Editing a backdrop-dependent layer can make it disappear while baking is paused
- where: packages/core/src/core/layers/tileHost.ts:127 (refreshTileLayer)
- scenario: Let a tiled layer containing a group with a destination-out composite paint once. Its bake rejects the backdrop dependency, clears its tiles, and switches the layer to live rendering. Pause baking with `tiles: 0`, then edit the layer so its damage feed returns a box. Refresh clears the backdrop flag, the paused budget prevents a bake from rediscovering the dependency, and the empty pyramid draws nothing on this and subsequent frames. The layer should keep drawing live while the host cannot establish a usable tiled replacement.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: invalidation clears the live fallback before a replacement is available
- confidence: sure

## Abandoned frames can retain unreachable damage feeds indefinitely
- where: packages/core/src/core/layers/tileHost.ts:300 (abandonFrame)
- scenario: Draw a tiled layer with a scene-specific damage feed, abandon the frame after the feed drains, then replace the scene or remove that layer before a successful frame. The removed feed stays in `carried`, because only reading that exact feed or disposing the host removes it. Repeating the sequence on the same renderer accumulates retired feed objects, including the scene state their methods close over. A completed frame should release carried damage for feeds no surviving tile layer needs.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: abandoned damage has no retirement path for removed feeds
- confidence: sure

## A failed split-bake finish leaves the pyramid waiting for a dead bake
- where: packages/core/src/core/layers/tileSplit.ts:182 (createTileBakes.bake)
- scenario: A costly tile returns null across several frames, then its last part succeeds but the renderer throws allocating or resolving the final texture in `TileBake.finish()`. The renderer closes the bake in its finally block and core clears `part` before calling finish. The catch around part drawing does not cover finish, so `dropped` never runs. The pyramid only removes ledger entries it made on the throwing call, leaving the earlier entry for this now-dead bake. After a pan it can retain that key indefinitely. If damage meets the orphan entry and the tile is later baked again, the new texture can also be installed stale even though it was baked after the edit.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: finish exceptions bypass bake-ledger cleanup
- confidence: sure

## Screen-sized strokes get thinner on high-DPI canvases when tiled
- where: packages/core/src/core/layers/tileSplit.ts:113 (createTileBakes.drawn)
- scenario: Opt a scene layer containing a `width: { px: 2 }` stroke into tiles and render at unit zoom and DPR 2. The host picks level 1 (two texels per world unit), but bakes through a DPR-1 target, where the stroke covers two texels. At this exact tile level the texture samples one-to-one in device pixels, so the stroke appears one CSS pixel wide. The same layer drawn live, including via `maxLevel` or the edit overlay, paints a two-CSS-pixel stroke. At matching tile density the two paths should agree.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileHost.ts, packages/renderer/src/retain/bakeTile.ts
- size: design
- cause: tile resolution includes DPR but screen-sized bake paint does not
- confidence: sure

## Screen-coordinate shaders restart their pattern at each tile
- where: packages/core/src/core/layers/tileHost.ts:136 (bakeWithoutBackdrop)
- scenario: A world-space tiled layer emits a custom shader like BY_FRAG_COORD in `packages/renderer/src/retain/contentBounded.shader.browser.test.ts`, using `fract(gl_FragCoord.x / 7.0)`. A live draw produces one continuous screen pattern. Every tile bake sees framebuffer coordinates starting over at its own origin, so the pattern jumps at tile edges and pans with the cached world tiles. Such a layer needs live rendering. The retained-surface renderer already detects this kind of shader and declines to cache it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/bakeTile.ts
- size: design
- cause: bake eligibility ignores target-dependent fragment coordinates
- confidence: sure

## A duplicate unknown layer ID gets a warning that says it draws
- where: packages/core/src/core/layers/unknownOrderIds.ts:12 (warnBadOrderIds)
- scenario: Pass `['gone', 'gone']` as the order after removing the layer named `gone`. The first occurrence warns that the ID draws nothing. The second warns that it draws once at its first place, even though `paintedLayers` filters out both. The warning should describe the actual draw count.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: duplicate warning assumes the ID exists
- confidence: sure

## Split bakes and live edit overlays exceed the clip limit for valid scenes
- where: packages/core/src/core/layers/tileSplit.ts:115 (createTileBakes.drawn)
- scenario: Draw a shape inside seven nested clipped containers, the depth the renderer supports. A whole bake can draw the tree. A split bake wraps the same tree in one more group clip and the renderer throws on entering the eighth clip, so a costly tile containing that shape fails to bake. The live edit wrapper in `tileCommandsFor` adds the same eighth clip when drawing that tree through an edited tile. The internal tile boundaries should leave the supported scene clip depth available.
- evidence: read
- severity: low
- fix: packages/core/src/core/layers/tileQuads.ts, packages/renderer/src/draw/clip.ts
- size: design
- cause: internal tile clips consume the scene clip budget
- confidence: sure

## A deferred tile request can use the only slot and cancel a visible partial bake
- where: packages/core/src/core/layers/tileHost.ts:259 (createTileHost.layerFrame)
- scenario: With `tiles: 1`, start a costly tile A in parts. Pan slightly so a second missing tile B becomes the center-priority tile while A remains on screen. B reaches `TileBakes.bake` first, and its estimated cost is beyond the remaining time, so it yields to A without drawing. The host still counts that request against the only slot, so A cannot take the turn it was kept for. Hold the new view for another frame and the same no-op happens, after which pruning cancels A. The frame should be able to spend its only slot on the in-flight tile when the first request draws nothing.
- evidence: read
- severity: medium
- fix: packages/core/src/core/layers/tileSplit.ts, packages/tiles/src/pyramid.ts
- size: design
- cause: no-op requests consume the allowance reserved for actual bake work
- confidence: sure

## A locally isolated blend disables tiling when the isolation comes from an effect
- where: packages/core/src/core/layers/tileHost.ts:84 (needsBackdrop)
- scenario: A tiled layer draws a group with a runnable blur effect and children consisting of a shape and a `destination-out` group. The erase applies within the blur group's own surface, so its destination is fully available in a tile bake. The host descends through the blur group because it has no explicit `isolate` flag, treats the local erase as a canvas-backdrop dependency, and permanently switches the unchanged layer to live rendering. A blend inside its own effect surface can be tiled, just as the same group carrying `isolate: true` can.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw.ts, packages/renderer/src/retain/bakeTile.ts
- size: design
- cause: eligibility checks only explicit isolation and misses runnable effect surfaces
- confidence: sure

## Replayed damage can lose its screen-pixel reach after an abandoned frame
- where: packages/core/src/core/layers/tileHost.ts:202 (createTileHost.damageOf)
- scenario: Two layers share a documented damage feed whose `since()` moves its current boxes and their reach estimates into a per-read map. A four-screen-pixel stroke moves next to a tile edge. After the first layer reads the change, the frame throws before reaching the second layer. The next `since()` answers an empty list and replaces the map. The host replays the old box but asks the current map for its reach, so the second layer can keep a neighboring tile containing the old stroke. The replay should carry the reach measured when the box was drained.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: abandoned-frame replay stores boxes without their per-read reach
- confidence: sure

## Files read

packages/core/src/core/layers/retain.ts
packages/core/src/core/layers/tileHost.ts
packages/core/src/core/layers/tileQuads.ts
packages/core/src/core/layers/tileSplit.ts
packages/core/src/core/layers/tiles.ts
packages/core/src/core/layers/unknownOrderIds.ts

<!-- done: 10 findings, files read: 6 -->
