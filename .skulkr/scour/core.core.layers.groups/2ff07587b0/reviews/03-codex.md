## Gating a class layer drops or misbinds its effects method
- where: packages/core/src/core/layers/gateLayer.ts:23 (gateLayer)
- scenario: Wrap a class implementing RenderLayer with an effects(view, dims) prototype method that supplies a blur. Even with the predicate true, the object spread omits the method and the layer draws without blur. An own unbound method that reads instance state can also lose its receiver.
- evidence: read
- severity: medium
- size: function
- cause: effects omitted from method forwarding
- confidence: sure

## Raster and embedded stacks draw layers that are hidden by default
- where: packages/core/src/core/layers/layerStack.ts:26 (layerStackCommands)
- scenario: Pass the same diagnostic layer with defaultVisible false to a canvas and to renderLayersToPixels or a viewport layer's source. The canvas omits it through paintedLayers, while the stack calls drawOneLayer unconditionally and includes the diagnostic pixels.
- evidence: read
- severity: medium
- size: line
- cause: stack bypasses layer visibility resolution
- confidence: sure

## Tiled layers resolve the same effects callback twice on a live frame
- where: packages/core/src/core/layers/render.ts:303 (drawTiledLayer)
- scenario: A layer with tiles supplies an animated effects callback that consumes the latest effect update when read. The first read returns a blur and selects live drawing, then drawLayerOnce reads it again and can get an empty list, dropping the blur for that frame. The same issue applies to a callback that throws on one read and succeeds on the next, losing the failure notification.
- evidence: read
- severity: medium
- size: function
- cause: tile eligibility discards the resolved effects result
- confidence: sure

## Re-enabling layer memoization can revive commands older than the last live draw
- where: packages/core/src/core/layers/render.ts:386 (layerCommands)
- scenario: A canvas switches the same logical screen layer between static and live editing modes. The static layer caches a blue rectangle under deps ['static']. The live layer drops deps and draws the rectangle red. When editing ends and the final red rectangle returns to the static variant, its unchanged mode key revives the old blue commands. The previous call had no deps and should have ended that cache entry's lifetime.
- evidence: read
- severity: medium
- size: line
- cause: uncached draw leaves the prior memoized entry intact
- confidence: sure

## Layer effects methods lose their receiver during rendering
- where: packages/core/src/core/layers/render.ts:361 (drawLayerOnce)
- scenario: A class implementing RenderLayer uses an effects(view, dims) method to return a blur sized from this.radius. The frame reads the function off the layer and effectsFor invokes it without its receiver, so the valid layer reports a draw failure and appears unblurred. The tiled probe has the same detached invocation.
- evidence: read
- severity: medium
- size: function
- cause: effects callback detached from its owning layer
- confidence: sure

## An explicitly source-over layer group can let a member erase layers below it
- where: packages/core/src/core/layers/layerGroup.ts:135 (wrapGroup)
- scenario: Draw an opaque background below a group whose first member draws a red fill and whose second member erases a hole using a destination-out command group. With composite set to source-over, the completed group should show the background through the hole. The renderer treats source-over as its ordinary blend and wrapGroup does not request isolation, so the eraser also cuts a hole in the background.
- evidence: read
- severity: medium
- size: line
- cause: explicit ordinary composite does not force a group surface
- confidence: sure

## A group member omitted from the explicit order suppresses the missing-member warning
- where: packages/core/src/core/layers/render.ts:225 (drawLayers)
- scenario: Configure a group with layers ['scene:art'] and an explicit layerOrder containing only 'scene:marks'. The group never runs even though scene:art is registered, and groupMembership suppresses the warning promised for names that match no layer being drawn. Adding scene:art to the order restores the group.
- evidence: read
- severity: low
- size: line
- cause: membership validated against registered ids instead of the ordered stack
- confidence: sure

## Files read

packages/core/src/core/layers/backgroundFill.ts
packages/core/src/core/layers/children.ts
packages/core/src/core/layers/dims.ts
packages/core/src/core/layers/gateLayer.ts
packages/core/src/core/layers/layerGroup.ts
packages/core/src/core/layers/layerStack.ts
packages/core/src/core/layers/layerVisibility.ts
packages/core/src/core/layers/redrawSource.ts
packages/core/src/core/layers/render.ts

<!-- done: 7 findings, files read: 9 -->
