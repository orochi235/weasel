## A canvas in another same-origin window is measured as if it were offscreen
- where: packages/labkit/src/loupe/sourceLens.ts:50 (sourceBoxIn)
- scenario: Run the loupe from a parent window against a canvas and host inside a same-origin iframe. The canvas fails the parent window's HTMLCanvasElement instanceof check, so a small canvas inset in the host is sampled as if it filled the host. Its own content box should determine the crop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ambient-window DOM brand check
- confidence: sure

## Removing a pixel source leaves its last picture on screen
- where: packages/labkit/src/loupe/sources/pixelSource.ts:106 (createPixelSource)
- scenario: A getter starts with a canvas, then returns null while the attached lens stays the same size. The paint callback exits before clearing, and no event is emitted for the getter change. The last image remains in the lens while there is no canvas to read.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing clear on the no-source path
- confidence: sure

## A resize during bitmap creation changes the capture metadata
- where: packages/labkit/src/loupe/sources/pixelSource.ts:150 (createPixelSource capture)
- scenario: Capture a 200px-wide backing store over a 100 CSS px box, then resize the backing store to 400px before createImageBitmap settles. The crop is taken at density 2 but metadata reads the live canvas again and reports density 4, halving the CSS width and shifting the reticle's location in the capture.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mutable backing dimensions read after await
- confidence: sure

## Split renders give two sibling portals the same React key
- where: packages/labkit/src/loupe/sources/renderSource.tsx:67 (RenderSourcePortals)
- scenario: Open a Split lens on a React render source. Both attached slots carry the same lensId, so React receives duplicate portal keys. If both slots turn over together, reconciliation can overwrite the first old portal in its keyed lookup, leaving stale content or effects behind. Each attached slot needs its own stable key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: portal identity keyed by lens instead of slot
- confidence: likely

## Pixel subscriptions stay on the canvas that existed at subscription time
- where: packages/labkit/src/loupe/sources/pixelSource.ts:89 (createPixelSource subscribe)
- scenario: Subscribe while the source getter returns null, or while it returns captured canvas A, then replace it with captured canvas B. The subscriber receives no notification from B even while B is retained and publishing frames. A stationary grid or Difference view can keep showing old output or never retry its missing capture.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: subscription bound to a snapshot of a live getter
- confidence: sure

## An eyedropper with no attached pixel lens cannot sample a captured WebGL source
- where: packages/labkit/src/loupe/sources/pixelSource.ts:92 (createPixelSource sample)
- scenario: Supply a captured WebGL CanvasSource beside a Live render in LensRegion and pick a color while only the Live lens is attached. LensRegion forwards sample to the pixel source, but the only paths that retain the captured canvas are pixel attachment and capture. The eyedropper returns null even while the WebGL renderer calls capture after every draw.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/LensRegion.tsx, packages/labkit/src/loupe/sources/lensSource.ts
- size: design
- cause: sampling has no captured-frame retention lifecycle
- confidence: sure

## The grid assumes square pixels for a canvas stretched unevenly
- where: packages/labkit/src/loupe/sources/pixelSource.ts:156 (createPixelSource capture)
- scenario: Put a 200×100 backing store in a 100×100 CSS box and magnify it at 16×. The lens correctly shows backing pixels that are 8 CSS px wide and 16 CSS px tall. The capture reports only the X density, which GridCanvas applies to both axes, drawing 8px rows and tinting the wrong parts of the image.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/lensSource.ts, packages/labkit/src/loupe/lens/GridCanvas.tsx, packages/labkit/src/loupe/lens/pixelGrid.ts
- size: design
- cause: two-axis backing geometry reduced to a scalar density
- confidence: sure

## A stack disappearing leaves its last picture on screen
- where: packages/labkit/src/loupe/sources/stackSource.ts:94 (createStackSource attach)
- scenario: An attached source's live stack getter becomes null, or its element ref clears during replacement. Every subsequent paint returns before clearing. A stationary, unchanged-size lens keeps showing the departed stack until a replacement happens to paint or the slot detaches.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing clear on the no-stack path
- confidence: sure

## Adding a timed layer leaves existing subscribers disconnected from the clock
- where: packages/labkit/src/loupe/sources/stackSource.ts:73 (createStackSource subscribe)
- scenario: Subscribe to a stack source while its layers are static, then add a timed layer and start playback. CanvasStack keeps the same source and updates its live stack value, but subscribe already returned a no-op. The lens image repaints while a still reticle's grid or capture consumer receives no ticks to update.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CanvasStack.tsx, packages/labkit/src/canvas/CanvasStackContext.ts
- size: design
- cause: clock subscription selected once from mutable layer configuration
- confidence: sure

## The Live stack merges layer-local drawing operations into one canvas
- where: packages/labkit/src/loupe/sources/stackSource.ts:95 (createStackSource attach)
- scenario: Place an annotation layer over a base layer and use destination-out to erase part of the annotation. In the stack the erase reveals the base canvas. The Live lens sends both layer callbacks to one context, so the same erase removes the base pixels too. Calling save and restore only isolates context state.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/canvasLens.ts
- size: design
- cause: layer rendering loses its separate compositing surfaces
- confidence: sure

## Detached render handles can put their slots back into the portal map
- where: packages/labkit/src/loupe/sources/renderSource.tsx:45 (createRenderSource attach)
- scenario: A host defers a request update, detaches a slot before that update runs, then the queued update arrives. The old handle inserts the detached element back into the map and mounts a portal into it. If the slot was reattached in the meantime, the old handle can overwrite the new request or delete its entry with a second detach.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot mutations lack a per-attachment ownership check
- confidence: sure

## Scene camera following stops permanently if the live spec is temporarily absent
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:88 (createSceneSource follow)
- scenario: Attach to a scene source with a camera thunk, temporarily have spec return null during a scene replacement, and then restore a thunk while the lens stays attached. The null frame exits before rescheduling, and neither updating the existing handle nor refreshing the source restarts following. Subsequent camera pans no longer move the lens.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transient spec state terminates the watcher
- confidence: sure

## A scene camera thunk can pan in place without updating the lens
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:90 (createSceneSource follow)
- scenario: A host keeps one mutable View and its camera thunk returns that object each frame. After the initial paint it updates view.x or view.scale.x in place. The watcher kept the same object and deepEqual short-circuits on identity, so the stationary lens never redraws through the new camera.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: remembered view aliases the mutable current view
- confidence: sure

## An absent scene is advertised as an available Live source
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:66 (createSceneSource)
- scenario: Configure the source with a spec getter that returns null while the scene loads and also offer a working Pixels source. The inherited render source status is always true, so resolveSource chooses Live, whose content returns null. The lens should fall back to Pixels while the scene source cannot render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited constant availability for an optional live scene
- confidence: sure

## One paint exception can stop unrelated cells from painting
- where: packages/labkit/src/loupe/sources/frameCell.ts:26 (attachFrameCell run)
- scenario: Two continuous cells share the documented useFrameSchedule callback. One stack layer throws on a frame while a resource is unavailable. The first run exits before rescheduling itself, and the scheduler has already emptied its queue, so the second run is skipped and also never reschedules. Both lenses can freeze after the resource recovers.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/useFrameSchedule.ts
- size: function
- cause: client paint errors escape shared frame dispatch and skip rescheduling
- confidence: sure

## A custom source's video frame is cropped using its element dimensions
- where: packages/labkit/src/loupe/sourceLens.ts:92 (drawSourceLens)
- scenario: A custom CanvasSource returns an HTMLVideoElement frame with an intrinsic width of 640 and no width attribute. This is a supported CanvasImageSource, but its width property is zero. The lens calculates a zero-width crop although drawImage reads the 640px intrinsic frame. The pixel capture path makes the same assumption.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/sources/pixelSource.ts
- size: function
- cause: intrinsic image dimensions assumed to match canvas width and height properties
- confidence: sure

## Capturing a single offscreen canvas unnecessarily requires a document
- where: packages/labkit/src/loupe/sources/pixelSource.ts:149 (createPixelSource capture)
- scenario: Capture an OffscreenCanvas from a worker with no host, using the capture API and no DOM slot. slotDocument evaluates the missing document global and throws before the bitmap operation, although the single-image branch of captureRect only needs createImageBitmap and the worker supplies it.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/sources/captureRect.ts
- size: function
- cause: eager document lookup before the DOM-free capture path
- confidence: sure

## A normal stack repaint can leave the grid's edge mask stale
- where: packages/labkit/src/loupe/sources/stackSource.ts:73 (createStackSource subscribe)
- scenario: With a pinned grid lens over a static stack, change a control so a layer moves an antialiased edge. useLayerScheduler repaints the stack and the attached lens shows the new edge. A stack without timed layers delivers no source update, so GridCanvas keeps tinting the previous edge until a request field changes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/useLayerScheduler.ts, packages/labkit/src/canvas/CanvasStackContext.ts, packages/labkit/src/canvas/CanvasStack.tsx
- size: design
- cause: subscriptions observe clock ticks but omit actual layer paints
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

<!-- done: 18 findings, files read: 9 -->
