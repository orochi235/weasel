## Canvases from another window are measured as offscreen canvases
- where: packages/labkit/src/loupe/sourceLens.ts:50 (sourceBoxIn)
- scenario: An app opens a same-origin iframe or pop-out window and creates a pixel source in the opener for a canvas mounted in that window. The canvas is connected but fails the opener's HTMLCanvasElement instanceof check. A canvas offset within the supplied host gets stretched across the whole host, shifting the patch and eyedropper lookup.
- evidence: read
- severity: low
- fix:
- size: line
- cause: canvas brand check uses the current realm
- confidence: sure

## A pixel lens keeps displaying the last canvas when its getter returns null
- where: packages/labkit/src/loupe/sources/pixelSource.ts:106 (createPixelSource)
- scenario: Keep a lens parked over a region while its canvas unmounts during a renderer replacement. If the getter now returns null, the paint callback returns without clearing the cell and the old image remains visible until another canvas arrives or the cell is detached.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing-source branch skips clearing
- confidence: sure

## Capture metadata can describe a resized canvas instead of the captured bitmap
- where: packages/labkit/src/loupe/sources/pixelSource.ts:152 (createPixelSource.capture)
- scenario: Capture from a 400-pixel-wide canvas shown at 200 CSS pixels, then resize its backing store to 800 while createImageBitmap is pending. The crop was computed at 2 pixels per CSS pixel, but the capture reports 4 and gives half the correct CSS width. A resize to zero can produce infinite or NaN metadata.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mutable frame dimensions read after await
- confidence: sure

## Pixel source subscriptions stay attached to an obsolete canvas
- where: packages/labkit/src/loupe/sources/pixelSource.ts:89 (createPixelSource.subscribe)
- scenario: Subscribe with Difference open over a captured WebGL canvas, then replace the canvas behind the getter while the reticle stays still. The listener is registered on the original source only. The replacement's capture notifications cannot trigger a fresh Difference capture. The same problem occurs when the getter is null at subscription time and the canvas mounts later.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription binds to a one-time getter result
- confidence: sure

## The eyedropper cannot start reading a captured canvas by itself
- where: packages/labkit/src/loupe/sources/pixelSource.ts:92 (createPixelSource.sample)
- scenario: Turn on the eyedropper without opening a lens over a WebGL canvas using a captured CanvasSource. The sampler reads frame() without retaining the source. With no readers, every producer capture is skipped and every eyedropper pick returns null, even while the canvas is redrawing.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: sample does not participate in captured-frame ownership
- confidence: sure

## Split comparison portals use duplicate React keys
- where: packages/labkit/src/loupe/sources/renderSource.tsx:67 (RenderSourcePortals)
- scenario: Open a Split comparison where both sides use the same render source. Both portals are siblings with the same lensId key. React warns, and toggling back to a single side can leave a portal associated with a removed slot because the sibling keys collide. Each slot needs its own stable portal key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: portal identity is keyed by lens rather than slot
- confidence: likely

## A scene lens never starts following a camera provided after attachment
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:88 (createSceneSource)
- scenario: Attach a lens while spec() returns null during scene loading, or while the scene uses a plain View. The scheduled follow callback exits. When the spec later supplies a view thunk, even an explicit refresh or request update does not restart the watcher, so later camera moves leave the parked lens showing the old patch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: follow loop terminates on a transient spec state
- confidence: sure

## Scene camera tracking misses moves when the camera updates a view in place
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:91 (createSceneSource)
- scenario: A view thunk returns one mutable View and an imperative pan updates its x field on each frame. The watcher stores that very object as seen, so deepEqual short-circuits on object identity even when the coordinates changed. The parked lens stays at the original pan until another input refreshes it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: previous view aliases live mutable camera state
- confidence: sure

## A stack lens keeps its last picture when the stack disappears
- where: packages/labkit/src/loupe/sources/stackSource.ts:94 (createStackSource)
- scenario: A caller keeps a lens attached across replacement or unmount of the stack returned by its live getter. The drawing callback no longer reaches drawCanvasLens, which normally clears the cell, so the previous stack's pixels remain through the gap.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing-stack branch skips clearing
- confidence: sure

## Stack sampling and capture disagree about which backing pixel is under the reticle
- where: packages/labkit/src/loupe/sources/stackSource.ts:40 (captureStack)
- scenario: A 101 CSS-pixel-wide stack at DPR 1.25 has a 126-pixel backing width after rounding. At host x=100, capture and pixel-mode drawing use x=125, while the eyedropper uses the actual displayed ratio 126/101 and samples x=124. A high-contrast boundary between those columns makes the picked color disagree with the magnified patch.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/canvasLens.ts
- size: function
- cause: nominal density substituted for the per-axis backing ratio
- confidence: sure

## The pixel grid draws square cells over a canvas stretched on one axis
- where: packages/labkit/src/loupe/sources/pixelSource.ts:155 (createPixelSource.capture)
- scenario: Magnify a 400×200 backing canvas displayed at 200×200 CSS pixels at 8×. The pixel lens shows 4 CSS-pixel-wide by 8 CSS-pixel-tall source pixels. Capture reports only the horizontal density as dpr, and GridCanvas uses it for both axes, so horizontal grid lines appear twice as often as the actual row boundaries.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/lensSource.ts, packages/labkit/src/loupe/lens/GridCanvas.tsx, packages/labkit/src/loupe/lens/pixelGrid.ts
- size: design
- cause: one density field describes two independent backing ratios
- confidence: sure

## The stack pixel grid misses ordinary repaints beneath a parked reticle
- where: packages/labkit/src/loupe/sources/stackSource.ts:73 (createStackSource.subscribe)
- scenario: Park a Pixels lens with Grid enabled over an untimed CanvasStack layer and edit its content. The layer scheduler repaints and the lens's continuous draw shows the new pixels, but the stack source sends no notification for the edit. GridCanvas keeps tinting the old edge mask until the request changes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/useLayerScheduler.ts, packages/labkit/src/canvas/CanvasStack.tsx, packages/labkit/src/canvas/CanvasStackContext.ts
- size: design
- cause: subscribers observe clock ticks instead of completed paints
- confidence: sure

## A missing scene is advertised as an available Live source
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:66 (createSceneSource)
- scenario: A host offers both the scene source and a pixel fallback while loading a scene. The scene source's supported null spec yields no portal content, but its inherited status always answers true. Source resolution selects the empty Live slot over the available Pixels fallback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional render-source status inherited by a conditional scene source
- confidence: sure

## Files read

packages/labkit/src/loupe/sourceLens.ts
packages/labkit/src/loupe/sources/captureRect.ts
packages/labkit/src/loupe/sources/frameCell.ts
packages/labkit/src/loupe/sources/lensSource.ts
packages/labkit/src/loupe/sources/pixelSource.ts
packages/labkit/src/loupe/sources/renderSource.tsx
packages/labkit/src/loupe/sources/sampling.ts
packages/labkit/src/loupe/sources/sceneSource.tsx
packages/labkit/src/loupe/sources/stackSource.ts

<!-- done: 13 findings, files read: 9 -->
