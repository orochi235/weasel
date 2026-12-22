## A failed initial redraw can strand a canvas hold and an attached reader
- where: packages/labkit/src/loupe/sources/canvasHold.ts:34 (hold)
- scenario: A captured WebGL source uses the documented requestRedraw callback to paint on the first retain. If that paint throws while a resource is temporarily unavailable, createCanvasSource rolls back its reader count, but the hold still records that source with a no-op release. The first lens attach also leaves its reader count incremented without returning a handle. Subsequent attempts while the source identity is unchanged skip retain even after drawing can recover, and the phantom reader can keep a later hold alive after all real readers detach.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/pixelSource.ts
- size: function
- cause: provisional hold and reader count survive failed setup
- confidence: sure

## The Pixels label can describe a resized canvas while capture still reads the old backing store
- where: packages/labkit/src/loupe/sources/pixelSource.ts:103 (createPixelSource)
- scenario: A retained captured canvas has a 200 px frame over a 100 CSS px box, then its backing width is set to 300 before the drawer produces the next frame. Capture and the attached lens still use the 200 px frame, but the label says Pixels 3× instead of Pixels 2×. The source explicitly supports sampling the prior frame through this resize interval.
- evidence: read
- severity: low
- fix:
- size: function
- cause: label measures canvas backing while paint and capture measure the presented frame
- confidence: sure

## A new subscription can hide a canvas replacement from existing subscribers
- where: packages/labkit/src/loupe/sources/relay.ts:33 (createRelay.subscribe)
- scenario: A lens is subscribed to a Pixels source while its canvas getter returns null. The canvas ref fills, and a second lens subscribes before the host's after-render refresh. The second subscription silently binds the relay to the canvas, so refresh sees no identity change and the first lens is never notified. For an ordinary canvas with no frame emissions, its cached unavailable status can persist until an unrelated render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscribe consumes a feed change without notifying existing listeners
- confidence: sure

## A static hand-assembled stack can mount without notifying source subscribers
- where: packages/labkit/src/loupe/sources/stackSource.ts:71 (createStackSource)
- scenario: Subscribe when the stack getter returns null. Then supply a hand-assembled stack with a visible static layer and no optional paints feed, as supported by the stack source tests, and call refresh. Status now returns true, but the relay sees null both before and after because there is no timed layer. A lens subscribed to the unavailable status misses the transition. Removing such a stack similarly goes unreported.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/relay.ts
- size: function
- cause: availability identity is represented only by an optional repaint feed
- confidence: sure

## A source can declare pixel output without implementing the required capture
- where: packages/labkit/src/loupe/sources/lensSource.ts:57 (LensSource)
- scenario: A custom LiteLoupe source follows the documented LensSource extension point and implements the common attach-only shape with produces set to pixels. The definition typechecks and can be reused in a full loupe. The ordinary slot accepts it, while Difference and Pixel grid refuse it with NO_CAPTURE. The documented requirement for pixel sources can be checked when the source is declared.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/sources/stackSource.ts, packages/labkit/src/loupe/regions/routedSource.ts
- size: design
- cause: capture is optional independently of the output discriminator
- confidence: sure

## A scene lens can keep the last dynamic camera after its getter switches to a static camera
- where: packages/labkit/src/loupe/sources/sceneSource.tsx:101 (createSceneSource.follow)
- scenario: A host uses the live spec getter and frame scheduler to follow a camera outside React. While a lens is attached and its reticle is still, the getter switches from a camera thunk to a different fixed View as the camera settles. The follow loop drops its previous snapshot and never refreshes the portal with the new fixed camera until another render or request arrives.
- evidence: read
- severity: low
- fix:
- size: function
- cause: camera watcher discards thunk-to-value transitions
- confidence: sure

## Files read

packages/labkit/src/loupe/sources/canvasHold.ts
packages/labkit/src/loupe/sources/captureRect.ts
packages/labkit/src/loupe/sources/frameCell.ts
packages/labkit/src/loupe/sources/lensSource.ts
packages/labkit/src/loupe/sources/pixelSource.ts
packages/labkit/src/loupe/sources/relay.ts
packages/labkit/src/loupe/sources/renderSource.tsx
packages/labkit/src/loupe/sources/sampling.ts
packages/labkit/src/loupe/sources/sceneSource.tsx
packages/labkit/src/loupe/sources/stackSource.ts
packages/labkit/src/loupe/sources/useFrameSchedule.ts

<!-- done: 6 findings, files read: 11 -->
