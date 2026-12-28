## Pixel mode still routes edits through the live vector camera
- where: packages/hud/src/loupe/vectorLens.ts:67 (createVectorLens)
- scenario: Create an interactive loupe, switch to Pixel, and move the aim during an asynchronous readback. The lens displays the previous bitmap while its registered view immediately uses the new aim, so a press on a visible object can select a different object.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts, packages/hud/src/loupe/pixelReadback.ts
- size: design
- cause: input view uses live camera independently of the displayed snapshot
- confidence: sure

## Exact vector colors are sampled at the lens magnification
- where: packages/hud/src/loupe/vectorLens.ts:85 (createVectorLens.exactAt)
- scenario: Aim a source-backed vector loupe at the antialiased edge of a shape on the canvas. The documented eyedropper sample uses the canvas camera and pixel ratio, but the sampler draws through the magnified camera at that pixel ratio. The edge coverage and resulting hex can change with magnification.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sample uses the lens camera instead of the source camera
- confidence: sure

## Source-backed vector loupes cannot refresh their WebGPU framebuffer fallback
- where: packages/hud/src/loupe/loupeFrames.ts:37 (watchLoupeFrames)
- scenario: Use a vector source whose exact sampler cannot answer, as covered by createLoupe.exact.test.ts, on a WebGPU canvas. The documented fallback goes to reader.pixel, which can only use a prior async region read. In a fresh vector loupe the presence of source suppresses every such read, so color stays null over drawn canvas pixels.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/loupeColors.ts
- size: function
- cause: presence of source is treated as a successful exact sample
- confidence: sure

## A round interactive loupe routes presses through its invisible corners
- where: packages/hud/src/loupe/vectorLens.ts:64 (createVectorLens)
- scenario: Use the default round shape with interactive enabled and press just inside a corner of its content rectangle, outside the circle. The HUD clips content to the circle and the window does not claim this point, but the registered view owns its full rectangular bounds. The press uses the lens camera instead of the canvas visible at that point.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasViewProps.ts, packages/core/src/domains/viewports/viewResolver.ts
- size: design
- cause: visual clip and input region use different shapes
- confidence: sure

## Vector eyedropper clicks away from the aim miss on WebGPU
- where: packages/hud/src/loupe/createLoupe.ts:319 (createLoupe.pick)
- scenario: Open a noninteractive vector loupe with views and no source on WebGPU, wait for a visible color to settle, then click a different colored area inside the magnified picture. The translated sample point is distinct from the cached one-pixel read at the aim. The synchronous pick returns null and never calls onPick.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/loupeFrames.ts, packages/hud/src/loupe/pixelReadback.ts
- size: design
- cause: vector picks require pixels outside the asynchronous cache
- confidence: sure

## Dragging a pixel loupe over its pin captures the loupe itself
- where: packages/hud/src/loupe/loupeFrames.ts:52 (watchLoupeFrames)
- scenario: Pin a pixel loupe over artwork, move the window until it covers its pin, and request a refresh or edit the artwork. The frame handler reads the already composited window and inserts that image into the loupe. The model's color sample rejects that same covered aim, so the picture can show its own chrome or older magnified content while the color retains its previous value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: picture capture bypasses the covered-aim check
- confidence: sure

## A glass-mode pixel loupe keeps showing the place it started
- where: packages/hud/src/loupe/loupeFrames.ts:49 (watchLoupeFrames)
- scenario: Create a pixel loupe with aimMode set to glass, wait for its first capture, then drag the window without resizing it. The live aim is the window center, but moving the window changes neither its captured size nor the camera or content version. No capture is requested at the new center, so the old picture moves with the window.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts
- size: function
- cause: moved glass aim does not invalidate pixel capture
- confidence: sure

## Canceling a pin drag changes Glass mode to Follow
- where: packages/hud/src/loupe/pinHandle.ts:63 (createPinHandle)
- scenario: Create a Glass loupe, drag its docked pin outside the lens until it previews a pinned aim, then cancel. The edit recorded the starting value as Follow because there was no pin. Canceling sets Follow, so the lens stops tracking its center.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/lensControls.ts
- size: function
- cause: two unpinned aim modes share one saved edit value
- confidence: sure

## Moving a lens programmatically leaves its controls visible at the new location
- where: packages/hud/src/loupe/lensControls.ts:58 (addLensControls)
- scenario: Hover near a loupe until its controls appear, then call the public window.setBounds to move it away from the stationary pointer. A redraw places the controls at the new location while the cached near flag remains true. They stay visible there until another pointer event.
- evidence: read
- severity: low
- fix:
- size: function
- cause: proximity is recomputed on pointer motion only
- confidence: sure

## A touch drag can re-aim the interactive loupe during the edit
- where: packages/hud/src/loupe/aimInput.ts:34 (lensAimInput)
- scenario: Touch down inside an interactive loupe and move far enough that the first held move lies outside it. With no prior unpressed move, the adapter tests the first move rather than the actual down point. Canvas routing already pinned the touch to the loupe on down, so the edit continues through a lens camera that now moves with the touch.
- evidence: read
- severity: medium
- fix: packages/loupe/src/actions.ts
- size: design
- cause: freeze decision infers the press origin from hover coordinates
- confidence: likely

## Rectangular zoom labels overlap at supported window sizes
- where: packages/hud/src/loupe/zoomTrack.ts:86 (createZoomTrack.draw)
- scenario: Resize a rectangular loupe to its allowed 80 px width with default stops. The zoom span is 44.8 px, leaving about 7.5 px between neighboring labels. The slider still draws every full label at 13 px plus the enlarged multiplication sign, so adjacent labels overprint each other.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zoom labels ignore spacing and measured widths
- confidence: sure

## Panning the panel under a parked vector loupe can leave its color stale
- where: packages/hud/src/loupe/createLoupe.ts:249 (createLoupe.content)
- scenario: Aim a vector loupe at a CanvasView panel with its own camera, park the aim, and pan only that panel across a color boundary. The magnified image follows the panel camera, but the color watch receives the outer canvas camera. With an unchanged content version, it does not resample the color at the parked aim.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/contentWatch.ts, packages/hud/src/loupe/vectorLens.ts
- size: function
- cause: the color watch tracks the wrong camera
- confidence: sure

## Updating the icon registry can leave stale loupe glyphs on redraw
- where: packages/hud/src/loupe/modeSwitch.ts:61 (createModeSwitch)
- scenario: Give a loupe the app icon registry and a mode or pin icon name, draw the controls, then register or replace that glyph and request a HUD redraw. Cached frame commands reuse the old glyph or its fallback when the control bounds and interaction state stay the same. The registry is read during drawing but contributes no cache dependency.
- evidence: read
- severity: low
- fix: packages/hud/src/loupe/pinHandle.ts
- size: function
- cause: frame cache ignores glyph changes
- confidence: sure

## A parked pixel loupe can retain pixels from before a backing-store resize
- where: packages/hud/src/loupe/loupeFrames.ts:49 (watchLoupeFrames)
- scenario: Change device-pixel ratio by moving the canvas to a different-density display while its CSS lens size, camera, and reported content version stay fixed. The next landed frame has a different pixel grid and crop, but the frame watcher compares only the lens's CSS size and keeps showing the old bitmap and pick data.
- evidence: read
- severity: low
- fix: packages/hud/src/loupe/pixelReadback.ts
- size: function
- cause: capture invalidation omits the backing-store geometry
- confidence: likely

## Files read

packages/hud/src/loupe/aimInput.ts
packages/hud/src/loupe/contentWatch.ts
packages/hud/src/loupe/createLoupe.ts
packages/hud/src/loupe/halo.ts
packages/hud/src/loupe/lensControls.ts
packages/hud/src/loupe/lensTone.ts
packages/hud/src/loupe/loupeColors.ts
packages/hud/src/loupe/loupeFrames.ts
packages/hud/src/loupe/loupeRoutes.ts
packages/hud/src/loupe/modeSwitch.ts
packages/hud/src/loupe/pinDraw.ts
packages/hud/src/loupe/pinHandle.ts
packages/hud/src/loupe/pixelReadback.ts
packages/hud/src/loupe/rimTracks.ts
packages/hud/src/loupe/textAlong.ts
packages/hud/src/loupe/vectorLens.ts
packages/hud/src/loupe/zoomTrack.ts

<!-- done: 14 findings, files read: 17 -->
