## A same-origin iframe canvas loses its client-space box
- where: packages/labkit/src/loupe/sourceLens.ts:50 (sourceBoxIn)
- scenario: Pass a connected canvas from a same-origin iframe to a lens running in the parent, with the host and reticle inside that iframe. The canvas fails the parent's HTMLCanvasElement identity check. An offset canvas then samples as if it filled the host, shifting the patch and eyedropper readings.
- evidence: read
- severity: low
- fix:
- size: line
- cause: realm-specific canvas check
- confidence: sure

## A paint exception can stop every lens sharing the frame scheduler
- where: packages/labkit/src/loupe/sources/frameCell.ts:26 (attachFrameCell)
- scenario: A stack layer's render callback throws once while painting a lens. The failed cell never schedules its next frame, and useFrameSchedule abandons the remaining callbacks in that frame's batch. Other continuous cells can freeze even after the transient error clears.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/useFrameSchedule.ts
- size: function
- cause: unisolated frame callbacks and rescheduling after paint
- confidence: sure

## A pixel cell keeps displaying a canvas after its getter returns null
- where: packages/labkit/src/loupe/sources/pixelSource.ts:106 (createPixelSource)
- scenario: A source getter returns a drawn canvas, then returns null when that canvas unmounts. On a scheduled frame, the attached cell returns before clearing its buffer. It continues showing the removed canvas indefinitely if no new canvas arrives and the request size stays the same.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: early return preserves the previous paint
- confidence: sure

## Pixel source subscriptions stay bound to the original canvas
- where: packages/labkit/src/loupe/sources/pixelSource.ts:89 (createPixelSource)
- scenario: Subscribe while a canvas getter returns null or canvas A. Once the getter returns captured canvas B, B can publish new frames while the subscriber hears none. An open grid or Difference view can keep its old result until another request change triggers a capture.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: subscription resolves the getter only once
- confidence: sure

## The eyedropper cannot start reading a captured canvas on its own
- where: packages/labkit/src/loupe/sources/pixelSource.ts:92 (createPixelSource)
- scenario: Turn on the eyedropper without opening a lens and pick a point on a WebGL canvas that calls its CanvasSource.capture after every draw. The pixel source never retains the canvas for sampling, so the canvas copies no frames and repeated picks return null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sampling never enters the retain lifecycle
- confidence: sure

## Resizing a canvas during a capture can corrupt the crop geometry
- where: packages/labkit/src/loupe/sources/pixelSource.ts:152 (createPixelSource)
- scenario: Take a capture from a canvas while it is resizing. The crop is calculated with the original backing dimensions, but if createImageBitmap is still pending when the canvas resizes, the returned DPR, crop size, and reticle offset use the new dimensions. If either dimension becomes zero, the metadata can be non-finite.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mutable frame dimensions read across an await
- confidence: likely

## A pixel grid uses horizontal density for both axes of a stretched canvas
- where: packages/labkit/src/loupe/sources/pixelSource.ts:156 (createPixelSource)
- scenario: Show a 200×200 backing canvas in a 200×100 CSS box and enable the grid at high zoom. The lens draws one backing pixel per CSS px horizontally and two per CSS px vertically, but the capture reports only the horizontal density. GridCanvas spaces its rows twice as far apart as the displayed pixel boundaries.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/lensSource.ts, packages/labkit/src/loupe/lens/GridCanvas.tsx, packages/labkit/src/loupe/lens/pixelGrid.ts
- size: design
- cause: scalar density for a per-axis crop
- confidence: sure

## Split Live lenses create two React portals with the same key
- where: packages/labkit/src/loupe/sources/renderSource.tsx:67 (RenderSourcePortals)
- scenario: Split one Live lens with comparison enabled. LensSlot attaches both sides with the same lensId to distinct slots, and the portal list uses that ID for both keys. React warns about the duplicate and its keyed reconciliation can lose track of a portal when slots are removed or reordered.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: portal key identifies the lens instead of the slot
- confidence: sure

## A detached render handle can reinsert its slot
- where: packages/labkit/src/loupe/sources/renderSource.tsx:46 (createRenderSource)
- scenario: A queued request update arrives after its handle detaches, such as a host coalescing aim changes into a frame before closing a lens. The old handle adds the slot back to the source, retaining its detached element and allowing a portal to mount into it again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: render handles stay writable after detach
- confidence: sure

## A scene lens misses in-place changes to a camera returned by a thunk
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:91 (createSceneSource)
- scenario: A camera thunk returns the same View object and the host changes its x, y or scale in place during a drag. The watcher compares that object with itself, so it never refreshes the portal while the reticle is still.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: previous camera held by reference
- confidence: sure

## An attached scene lens stops following after a temporary missing scene or static view
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:88 (createSceneSource)
- scenario: An attached scene starts with a static view, then receives a view thunk after camera setup, or its spec briefly returns null during a scene swap. The pending follow callback exits without rescheduling. Later camera motion cannot refresh that lens until it reattaches.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: temporary input ends the camera watcher
- confidence: sure

## A stack cell keeps its previous image when the stack disappears
- where: packages/labkit/src/loupe/sources/stackSource.ts:94 (createStackSource)
- scenario: A stack source's getter temporarily returns null while a lens remains attached, such as while its stack remounts. The frame callback skips paint and leaves the previous layer composite visible even though the stack no longer has anything to show.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing stack bypasses clearing
- confidence: sure

## Stack source subscriptions miss a replacement stack or newly timed layers
- where: packages/labkit/src/loupe/sources/stackSource.ts:73 (createStackSource)
- scenario: Open a pixel grid while the stack has only untimed layers, then enable a timed layer on the same stack. The existing subscriber has only a no-op unsubscribe and receives no ticks, so the lens keeps repainting while its grid capture stays stale. Replacing one timed stack with another can similarly leave the listener attached to the former clock.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed subscription to live stack inputs
- confidence: sure

## A scene source blocks fallback while it has no scene
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:66 (createSceneSource)
- scenario: Offer a scene source as Live and a ready canvas source as Pixels while the scene getter returns null during loading. The Live source inherits an unconditional true status, so resolveSource selects it and the slot stays blank instead of using the available Pixels source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited render status ignores scene availability
- confidence: sure

## Scene lenses drop the requested DPR
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:72 (createSceneSource)
- scenario: Request a 2× scene lens on a 1× display. SceneViewCanvas supports a DPR override, but receives none and uses the display's 1× density. Cycling a scene lens between 1× and 2× therefore leaves the backing density unchanged.
- evidence: read
- severity: low
- fix:
- size: line
- cause: request DPR omitted from canvas props
- confidence: sure

## A synchronous first redraw can leak a pixel source retain
- where: packages/labkit/src/loupe/sources/pixelSource.ts:73 (createPixelSource)
- scenario: Subscribe to a captured canvas through the pixel source and request a patch in the frame listener. The first lens attachment retains the canvas, whose requestRedraw immediately draws and emits a frame. The listener's capture reenters hold before the outer retain is recorded and takes its own retain. The outer assignment overwrites that release callback. After detach and capture expiry the canvas still copies frames.
- evidence: read
- severity: low
- fix:
- size: function
- cause: retained identity published after a reentrant callback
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

<!-- done: 16 findings, files read: 9 -->
