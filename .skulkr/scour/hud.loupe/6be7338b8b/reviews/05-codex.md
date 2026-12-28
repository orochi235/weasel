## Pixel-mode interaction can edit a different object from the one in the displayed bitmap
- where: packages/hud/src/loupe/vectorLens.ts:67 (createVectorLens)
- scenario: Turn on editing in LoupeDemo, choose Pixel, and move the aim then immediately press inside the lens before the bitmap read settles → the registered view routes through the current aim and ideal vector magnification, while the lens still displays the previous bitmap. The clicked object can differ from the displayed one.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts
- size: design
- cause: live input camera independent of pixel capture
- confidence: sure

## A round interactive lens routes input through its invisible corners
- where: packages/hud/src/loupe/vectorLens.ts:64 (createVectorLens)
- scenario: Click inside a corner of a round lens's content rectangle but outside the painted circle → the window has no hit there, while the registered interactive view contains the point and routes it through the magnified camera. The visible canvas object under the pointer should receive the click.
- evidence: read
- severity: medium
- size: design
- cause: rectangular registration for circular content
- confidence: sure

## Exact vector picks include layers the lens hides
- where: packages/hud/src/loupe/vectorLens.ts:82 (exactAt)
- scenario: Supply a source with a default-hidden red layer over a visible blue layer → the viewport's layerStackCommands filters the red layer out, but exactAt passes the raw source or stack layers to planLayerSample, which draws every supplied layer. The color readout and picks can report red over visible blue. Stack order overrides are also lost.
- evidence: read
- severity: medium
- size: function
- cause: exact sampling skips layer visibility and order
- confidence: sure

## Canceling a pin drag from Glass switches the loupe to Follow
- where: packages/hud/src/loupe/pinHandle.ts:63 (createPinHandle)
- scenario: Create a loupe with aimMode 'glass', drag its docked pin onto the canvas, and cancel → the edit restores its captured Follow value. The lens should return to aiming at its own center in Glass mode.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/lensControls.ts
- size: function
- cause: all unpinned aim modes captured as Follow
- confidence: sure

## A pixel glass loupe magnifies its own previous image
- where: packages/hud/src/loupe/loupeFrames.ts:49 (watchLoupeFrames)
- scenario: Set a loupe to Glass and Pixel on a painted canvas → its aim is the center of the lens, so the post-paint crop reads the loupe's own backdrop and previous image. The magnifier should show the content under its center. The same feedback occurs when a pinned pixel loupe is moved over its pin and a refresh captures it there.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/pixelReadback.ts, packages/hud/src/loupe/createLoupe.ts
- size: design
- cause: framebuffer sampled after overlay paint
- confidence: sure

## A newly created pixel loupe can show a picture but keep a null color at its initial aim
- where: packages/hud/src/loupe/loupeFrames.ts:29 (watchLoupeFrames)
- scenario: Create a following pixel loupe on WebGL over a canvas with opaque content at (0, 0), and leave the pointer parked outside the workspace → the first visible frame requests a crop due to its size, but the first content-watch check returns false. The model has no pending sample for its initial Follow aim, and synchronous WebGL crop completion does not resample. The picture stays translucent and the color stays null until input or another tracked change.
- evidence: read
- severity: low
- fix: packages/hud/src/loupe/createLoupe.ts
- size: function
- cause: initial picture and color invalidation are independent
- confidence: sure

## Vector-mode picks away from the aim fail on WebGPU
- where: packages/hud/src/loupe/loupeFrames.ts:39 (watchLoupeFrames)
- scenario: In a WebGPU canvas with a vector loupe over the full stack, aim at a colored shape until the color readout settles, then click that shape a few pixels off the center of the magnified picture → pick maps the click to a different source pixel. The only vector-mode readback populates the aim pixel, so the click returns null despite visible color.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts, packages/hud/src/loupe/pixelReadback.ts
- size: design
- cause: synchronous picks rely on an aim-only asynchronous cache
- confidence: sure

## Switching to vector on a stationary WebGPU aim can leave a stale color when exact sampling falls back
- where: packages/hud/src/loupe/loupeFrames.ts:37 (watchLoupeFrames)
- scenario: Supply explicit layers on a WebGPU-only host where the offscreen WebGL raster sampler cannot open a context. After aiming over opaque content in vector mode, exact sampling returns null and loupeColors falls back to the framebuffer, but the frame handler never starts a WebGPU color read for a lens with source layers. The readout stays null or uses an older pixel-mode read.
- evidence: read
- severity: low
- fix: packages/hud/src/loupe/loupeColors.ts
- size: design
- cause: source presence used as proof that exact sampling succeeded
- confidence: sure

## A touch drag can re-aim an interactive lens as soon as it crosses the rim
- where: packages/hud/src/loupe/aimInput.ts:34 (lensAimInput)
- scenario: With no prior hover, touch a magnified object just inside the lens and move outside the window before the first held hover is delivered → the freeze decision uses the first move, which is outside, so the same drag edits through a moving magnification camera. Freeze should use where the touch actually began.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/loupeRoutes.ts
- size: design
- cause: press origin inferred from a move
- confidence: sure

## Moving the window programmatically leaves ring visibility tied to its old position
- where: packages/hud/src/loupe/lensControls.ts:58 (addLensControls)
- scenario: Hover near the lens to show its controls, then use the public window.setBounds to move the lens across the canvas without moving the pointer → the controls remain visible near the new window until another pointer event. Moving a previously distant lens under a parked pointer has the inverse result. Visibility should reflect the current window bounds on the redraw setBounds requests.
- evidence: read
- severity: low
- size: function
- cause: proximity cached only on pointer movement
- confidence: sure

## Narrow rectangular lenses draw overlapping zoom labels
- where: packages/hud/src/loupe/zoomTrack.ts:90 (createZoomTrack)
- scenario: Resize a rectangular lens to its normal 80 CSS px minimum with default zoom stops → its 44.8 px zoom track spaces seven stops about 7.5 px apart, and every full label is centered above its stop. At 13 px type, adjacent labels such as 16×, 32× and 64× overprint each other.
- evidence: read
- severity: low
- size: function
- cause: fixed label density on a resizable track
- confidence: sure

## The pin steals presses from the mode switch on small round lenses
- where: packages/hud/src/loupe/rimTracks.ts:16 (pinDockIn)
- scenario: Resize a round lens to the normal 80 px minimum. The ring radius is 54 px, so its mode track near 104 degrees is about 11.3 px from the pin dock at 92 degrees. This point is inside the painted mode segment and inside the pin's 12 px hit radius. The pin sits above the switch and receives the click.
- evidence: read
- severity: low
- fix: packages/hud/src/loupe/pinHandle.ts
- size: function
- cause: fixed angular spacing with fixed pixel hit radii
- confidence: sure

## On a stationary pixel aim, a backing-buffer density change leaves the previous crop in place
- where: packages/hud/src/loupe/loupeFrames.ts:47 (watchLoupeFrames)
- scenario: Use the documented plain source lens without contentVersion and change the canvas backing dimensions for a new device pixel ratio while keeping its CSS size and camera fixed → the rendered scene now has different device pixels, but the watch and capture size compare equal. The lens keeps showing the previous bitmap until the pointer moves or the caller refreshes.
- evidence: read
- severity: low
- fix: packages/hud/src/loupe/contentWatch.ts, packages/hud/src/loupe/createLoupe.ts
- size: function
- cause: capture invalidation omits drawing-buffer density
- confidence: sure

## A failed WebGPU read can settle a refresh with the old cached color
- where: packages/hud/src/loupe/pixelReadback.ts:152 (readColor)
- scenario: With a parked vector aim and a cached color on WebGPU, refresh after an edit while the next framebuffer read rejects → the rejection invokes the same callback as success. The model resamples the same cached pixel and marks its sample settled without invalidating it, leaving a stale color until another refresh.
- evidence: read
- severity: low
- fix: packages/hud/src/loupe/loupeFrames.ts, packages/core/src/canvas/readback.ts
- size: function
- cause: failed read reported as successful cache refresh
- confidence: sure

## Vector Glass shows source artwork that its eyedropper refuses to pick
- where: packages/hud/src/loupe/createLoupe.ts:319 (createLoupe)
- scenario: Use a plain vector lens with an explicit source and Glass aim mode over a solid rectangle, then click the center of the rectangle in the lens → vector drawing can see the rectangle directly from the source, but model.pick rejects the mapped point because the window covers it. The color is available from the source sampler without reading the HUD.
- evidence: read
- severity: medium
- fix: packages/loupe/src/model.ts
- size: design
- cause: source sampling inherits framebuffer occlusion rules
- confidence: sure

## The vector color callback documents a different sampling camera from the implementation
- where: packages/hud/src/loupe/createLoupe.ts:83 (LoupeBaseOptions)
- scenario: A consumer uses onColorChange to report the original canvas color under the pointer for a source layer that changes its colors at a zoom threshold → the documentation promises the canvas's own view and pixel ratio, but exactAt samples the inner magnified view, so the callback can report the layer's high-zoom color at an ordinary outer zoom.
- evidence: read
- severity: low
- fix: packages/hud/src/loupe/vectorLens.ts
- size: design
- cause: public sampling contract diverges from the magnified sample
- confidence: sure

## Disposing the exposed window while its HUD is unbound leaves the loupe registered
- where: packages/hud/src/loupe/loupeFrames.ts:25 (watchLoupeFrames)
- scenario: Detach the HUD while keeping its SceneCanvas mounted, then dispose the exposed loupe.window and leave the HUD detached → the window goes away, but the unbound HUD cannot emit the frame that calls model.dispose. The loupe view and frame subscriptions remain registered, and any allocated pixel bitmap or exact sampler stays alive until the handle is used again or the HUD rebinds.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts, packages/hud/src/widgets/window/window.ts
- size: function
- cause: resource teardown deferred to a frame that may never land
- confidence: sure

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

<!-- done: 17 findings, files read: 17 -->
