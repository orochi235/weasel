## A connected canvas with no content area is sampled as if it filled the host
- where: packages/labkit/src/loupe/sourceLens.ts:53 (sourceBoxIn)
- scenario: A connected canvas with a populated backing buffer is hidden with display:none → its zero-size content box falls through to the whole host, so a lens can display it and the eyedropper can pick its pixels anywhere in the host. The canvas has no visible content to magnify or pick.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/pixelSource.ts
- size: function
- cause: empty DOM box treated as an unplaced canvas
- confidence: sure

## A canvas in a same-origin iframe is mistaken for an offscreen canvas
- where: packages/labkit/src/loupe/sourceLens.ts:50 (sourceBoxIn)
- scenario: Mount a lens and its host in an iframe using a portal from the parent window, with a connected canvas offset inside the host → the canvas fails the parent window's HTMLCanvasElement check and the lens uses the whole host as the source box. The reticle should map through the actual canvas position and size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: realm-dependent canvas check
- confidence: sure

## A pixel lens keeps showing its last image when the source getter returns null
- where: packages/labkit/src/loupe/sources/pixelSource.ts:106 (createPixelSource)
- scenario: An attached pixel lens draws a canvas and the getter then returns null, for example while a renderer is replaced → the frame callback releases the old source but skips drawing and clearing, so the lens keeps showing the old pixels until another source arrives or the cell detaches.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: early return leaves the previous frame on the cell
- confidence: sure

## A resize during capture changes the metadata of a bitmap already cropped
- where: packages/labkit/src/loupe/sources/pixelSource.ts:152 (createPixelSource.capture)
- scenario: Capture from a 400-pixel backing canvas displayed at 200 CSS px, then resize its backing buffer to 600 while createImageBitmap is pending → the crop uses density 2 but the returned dpr, box and reticle offset use density 3. Capture consumers should receive the geometry of the frame that was cropped.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mutable frame dimensions read again after await
- confidence: sure

## Pixel source subscribers stay on the canvas resolved at subscription time
- where: packages/labkit/src/loupe/sources/pixelSource.ts:89 (createPixelSource.subscribe)
- scenario: A source getter initially returns canvas A and later returns captured WebGL canvas B while a Difference view remains mounted → the subscription stays on A even when another capture resolves and retains B, so B's subsequent frames do not invalidate Difference. A subscription made before the first canvas exists likewise never receives its frames.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: subscription bound to a one-time getter result
- confidence: sure

## Split render portals share the same React key
- where: packages/labkit/src/loupe/sources/renderSource.tsx:67 (RenderSourcePortals)
- scenario: A Split comparison attaches two DOM slots for the same lens ID → both sibling portals have the same key, so React cannot reconcile their identities reliably when other slots detach or the split changes. Each attached slot needs its own stable portal identity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lens ID used as slot identity
- confidence: sure

## A replaced or detached render handle can still mutate the slot registry
- where: packages/labkit/src/loupe/sources/renderSource.tsx:46 (createRenderSource)
- scenario: Update a handle after detaching it, or attach a replacement to the same element before detaching the old handle → the old handle can recreate a removed portal or delete the replacement. Only the current attachment should be allowed to modify its entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot map writes have no attachment ownership check
- confidence: sure

## A scene lens stops following when its spec temporarily lacks a camera thunk
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:88 (createSceneSource.follow)
- scenario: Keep a lens attached while its scene uses a static View, then update the scene spec to use a thunk driven by an external camera → the watcher has already stopped and a source refresh does not restart it. The lens fails to follow subsequent external pans until a fresh attach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: watcher stops on a mutable spec condition
- confidence: sure

## An attached stack lens keeps stale pixels after the stack becomes unavailable
- where: packages/labkit/src/loupe/sources/stackSource.ts:94 (createStackSource)
- scenario: An attached lens paints a stack and the stack getter then returns null while the slot stays attached → the paint callback skips drawing without clearing the cell, leaving the last image visible even though the stack no longer exists.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: early return leaves the previous frame on the cell
- confidence: sure

## A scene lens misses camera mutations when the thunk reuses its View
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:90 (createSceneSource.follow)
- scenario: A camera thunk returns a mutable View object and panning changes its x field in place → seen still points to that same object, deepEqual returns true, and the lens keeps its old camera until an unrelated render. The lens should refresh when the camera coordinates change.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: previous camera stored by reference
- confidence: sure

## The scene lens drops the requested DPR
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:73 (createSceneSource)
- scenario: Attach a scene source with a 160 CSS px slot and a DPR request of 1 on a DPR 2 display → SceneViewCanvas uses its device default and renders at DPR 2. A host changing the lens DPR gets the same scene raster density regardless of the request.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: request.dpr is omitted from the scene canvas props
- confidence: sure

## The eyedropper cannot pick a captured canvas without a pixel lens or recent capture
- where: packages/labkit/src/loupe/sources/pixelSource.ts:92 (createPixelSource.sample)
- scenario: A WebGL region calls CanvasSource.capture after every draw, and the user picks a color with no pixel lens attached, or with only the region's Live lens attached → the pixel source has never retained the canvas, so its sampler always returns null. The region's Live source delegates sampling to that same pixel source.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/regions/LensRegion.tsx, packages/labkit/src/loupe/lens/useLabSwitch.ts
- size: design
- cause: the sampling lifecycle never acquires a canvas reader
- confidence: sure

## Stack subscribers miss ticks when the stack changes from static to timed
- where: packages/labkit/src/loupe/sources/stackSource.ts:73 (createStackSource.subscribe)
- scenario: Mount a lens over a static CanvasStack, then make one layer timed and repaint it through ticks while keeping the same stack source → the existing subscription is a no-op, so it never reports the timed updates. Replacing the tick emitter after subscribing likewise leaves the listener on the old emitter.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/CanvasStack.tsx
- size: design
- cause: tick subscription uses a one-time surface snapshot
- confidence: sure

## Stack magnification and capture can select a different pixel from the eyedropper
- where: packages/labkit/src/loupe/sources/stackSource.ts:40 (captureStack)
- scenario: A 101 CSS px stack at DPR 1.25 has a 126 px backing buffer. At x=100.05, magnification and capture use 125.0625 backing px, but the presented mapping and eyedropper use about 124.815. With a color boundary at backing x=125, the reticle falls on different sides of it in the lens and the eyedropper.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/canvasLens.ts
- size: function
- cause: nominal DPR used in place of the rounded backing-store scale
- confidence: sure

## A video frame can be drawn using its HTML attributes instead of its intrinsic size
- where: packages/labkit/src/loupe/sourceLens.ts:92 (drawSourceLens)
- scenario: Supply a custom CanvasSource whose frame is a playing 1920×1080 HTMLVideoElement with width and height attributes of 320×180, which the CanvasImageSource type allows → sourceRegion scales the crop as if the backing frame were 320×180, but drawImage interprets those coordinates in intrinsic video pixels. Both magnification and capture read the wrong patch.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/sources/pixelSource.ts
- size: function
- cause: frame dimensions assumed to have canvas semantics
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

<!-- done: 15 findings, files read: 9 -->
