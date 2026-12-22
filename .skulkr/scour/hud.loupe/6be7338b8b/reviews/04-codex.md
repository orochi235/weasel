## Switching modes leaves the parked aim's color from the previous mode
- where: packages/hud/src/loupe/createLoupe.ts:269 (createLoupe)
- scenario: With a pinned aim and a source layer obscured by chrome, switch from vector to pixel. The bitmap refreshes, but a synchronous readback never resamples the model's color. The old exact-layer color remains until another event invalidates it, although pixel mode should report the framebuffer color.
- evidence: read
- severity: medium
- fix: packages/loupe/src/model.ts
- size: function
- cause: mode change invalidates the picture without invalidating the sampled color
- confidence: sure

## A lens still routes edits through its vector camera in pixel mode
- where: packages/hud/src/loupe/vectorLens.ts:63 (createVectorLens)
- scenario: Switch an interactive lens aimed at a separate CanvasView to pixel mode and click inside it. The registered input view remains active and routes the click through its live vector camera, even while the displayed bitmap can still show a previous aim or frame. Input can select or move a different object from the one displayed.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts
- size: design
- cause: routing remains attached to the live vector view regardless of display mode
- confidence: sure

## Mode switch claims clicks in the visible gap between segments
- where: packages/hud/src/loupe/modeSwitch.ts:44 (createModeSwitch)
- scenario: Click the gap halfway along the Vector and Pixel track. Drawing leaves a gap on both sides of the midpoint, but hit testing assigns the gap to one segment or the other, so clicking blank space can switch modes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hit intervals omit the padding used by the painted segments
- confidence: sure

## Two view-backed loupes can recurse while resolving their cameras
- where: packages/hud/src/loupe/vectorLens.ts:57 (createVectorLens)
- scenario: Add two loupes to the same SceneCanvas and aim both at ordinary canvas content. Resolving the first camera asks viewAt to exclude only the first lens. The registry resolves the second camera before checking whether its rect contains the aim, and that camera's lookup can resolve the first again. Painting can fail with a stack overflow even with disjoint windows.
- evidence: read
- severity: high
- fix: packages/core/src/canvas/viewRegistry.tsx
- size: design
- cause: derived camera lookup re-enters another lens's lookup without a shared exclusion or cycle guard
- confidence: sure

## A color pick in pixel mode can disagree with the displayed zoomed pixel
- where: packages/hud/src/loupe/createLoupe.ts:277 (createLoupe)
- scenario: In a 200 CSS px lens at 4× and DPR 1, the displayed crop is 50 pixels wide. Click 1 CSS px left of center over a source with different colors in adjacent pixels. The bitmap puts the aim texel immediately right of the midpoint, so this click sees its left neighbor. The pick maps the offset to −0.25 source px, which rounds back to the aim texel. The reported color differs even after the bitmap settles.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/pixelReadback.ts
- size: design
- cause: pick samples a fresh framebuffer coordinate instead of the displayed bitmap's texel
- confidence: sure

## A vector loupe cannot sample framebuffer colors on WebGPU
- where: packages/hud/src/loupe/createLoupe.ts:268 (createLoupe)
- scenario: Open a view-backed vector loupe without a source on a WebGPU canvas and aim at an opaque object. With no exact layers the color sampler falls back to the framebuffer, but WebGPU pixel() can only answer from a completed region read. Vector mode never issues one, so color and aim-point picks stay null on a lens opened in that mode.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/pixelReadback.ts
- size: design
- cause: asynchronous framebuffer color sampling depends on a picture request limited to pixel mode
- confidence: sure

## Pixel mode retains the previous crop when a fresh read cannot answer
- where: packages/hud/src/loupe/pixelReadback.ts:119 (createPixelReadback)
- scenario: After a pixel bitmap has landed, the canvas reader becomes unavailable during a backend transition and refresh requests a new picture. A null read returns without dropping the previous bitmap, and due has already consumed the request. The lens can keep painting old content over the backdrop despite having no current read.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a failed read leaves the previous bitmap active
- confidence: likely

## Programmatic window resizing stretches a parked pixel loupe's old crop
- where: packages/hud/src/loupe/createLoupe.ts:277 (createLoupe)
- scenario: Pin a pixel loupe, let its bitmap settle, and resize its public window with setBounds. That setter invalidates the window but does not send onResize, and the content watch does not track the lens dimensions. The next draw stretches the old crop into the new rect instead of maintaining magnification until a separate refresh occurs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: crop invalidation depends on an interactive resize callback
- confidence: sure

## Releasing over a new zoom stop can throw when the factor callback hides the lens
- where: packages/hud/src/loupe/zoomTrack.ts:119 (createZoomTrack)
- scenario: Supply an onFactorChange callback that hides the loupe after a zoom choice. When the up event first reaches a new stop, dragTo calls the callback, the wrapped setHidden synchronously cancels the gesture and clears press, and the up handler then dereferences press.edit. Hiding should cancel without crashing the pointer handler.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the release handler assumes the press survives an external callback
- confidence: sure

## Pixel loupe darkens translucent framebuffer content
- where: packages/hud/src/loupe/pixelReadback.ts:125 (createPixelReadback)
- scenario: Magnify a half-opaque red shape painted onto a transparent canvas. The framebuffer reader returns premultiplied bytes (about 128,0,0,128), but createImageBitmap consumes the ImageData as straight-alpha input. Once composited over the lens backdrop, the red contribution is effectively halved again. The magnified pixel should retain the original color and opacity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: premultiplied readback bytes are passed to a straight-alpha bitmap source
- confidence: sure

## A click in the lens's cropped-out margin picks a canvas edge pixel
- where: packages/hud/src/loupe/pixelReadback.ts:93 (createPixelReadback)
- scenario: In pixel mode, pin the aim a few pixels from the canvas's left edge, with a red stripe at the edge and a white lens backdrop. The crop placement shows white to the left of the stripe where the requested crop lies outside the canvas. Clicking that white margin maps to a negative source x, but the single-pixel read clamps it to the red edge and reports red where the lens has no sampled pixel.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts
- size: function
- cause: pick coordinates are clamped even where the displayed crop has no texel
- confidence: sure

## A round lens can pick from a corner where it paints no magnification
- where: packages/hud/src/loupe/createLoupe.ts:358 (handleOver)
- scenario: Invoke pick(p) on a round loupe with p one pixel in from the top-left corner of window.contentRect. The HUD clips the image to a circle, but the forwarded model method accepts the rectangle corner and can report a color and call onPick even though the point is outside the lens.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the public point-pick path applies only rectangular containment
- confidence: sure

## Stopping over a different panel can make an exact-source color pick read obscuring chrome
- where: packages/hud/src/loupe/createLoupe.ts:274 (createLoupe)
- scenario: Configure a vector loupe with both views and a source narrowing the layer stack, then aim at a CanvasView where a source object is covered by another layer. The lens follows the panel and filters the displayed layers by source, but the color path disables exact sampling whenever the aim resolves to a panel, allowing the covering framebuffer color to answer instead.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/loupeColors.ts, packages/hud/src/loupe/vectorLens.ts
- size: design
- cause: source-filtered rendering and color sampling use different layer and camera selection
- confidence: sure

## Files read

packages/hud/src/loupe/aimInput.ts
packages/hud/src/loupe/contentWatch.ts
packages/hud/src/loupe/createLoupe.ts
packages/hud/src/loupe/halo.ts
packages/hud/src/loupe/lensControls.ts
packages/hud/src/loupe/lensTone.ts
packages/hud/src/loupe/loupeColors.ts
packages/hud/src/loupe/loupeRoutes.ts
packages/hud/src/loupe/modeSwitch.ts
packages/hud/src/loupe/pinDraw.ts
packages/hud/src/loupe/pinHandle.ts
packages/hud/src/loupe/pixelReadback.ts
packages/hud/src/loupe/rimTracks.ts
packages/hud/src/loupe/textAlong.ts
packages/hud/src/loupe/vectorLens.ts
packages/hud/src/loupe/zoomTrack.ts
<!-- done: 13 findings, files read: 16 -->
