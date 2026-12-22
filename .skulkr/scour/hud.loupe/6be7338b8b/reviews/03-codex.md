## A loupe keeps reading the magnified image while hidden
- where: packages/hud/src/loupe/createLoupe.ts:298 (createLoupe)
- scenario: Hide a pixel loupe and keep moving the viewport or editing the scene. Each new camera or content version can queue a pixel capture while the window is hidden. Keeping a loupe hidden should suspend its framebuffer captures until it is shown.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: capture gate omits window visibility
- confidence: sure

## Switching a parked loupe's mode leaves its color from the old source
- where: packages/hud/src/loupe/createLoupe.ts:280 (createLoupe)
- scenario: Park a vector loupe with explicit source layers over opaque art covered by other canvas chrome. Let the exact source color settle, then call setMode('pixel') at the same aim. The picture capture requests redraw, but synchronous capture never requests a color resample and the camera and content version can stay fixed. The color should switch to the framebuffer color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: model change schedules a bitmap but does not invalidate the color on mode changes
- confidence: sure

## Vector mode cannot report framebuffer colors on WebGPU
- where: packages/hud/src/loupe/createLoupe.ts:269 (createLoupe)
- scenario: Open a vector loupe without source layers on a WebGPU canvas. Its pixel sampler can only answer from the last asynchronous region read, and vector mode never requests one. The displayed picture stays translucent and the eyedropper returns null over opaque art until a pixel-mode read happens to seed the cache.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/pixelReadback.ts
- size: design
- cause: asynchronous framebuffer sampling depends on the pixel-mode picture cache
- confidence: sure

## Programmatic resize stretches a pixel loupe's old capture
- where: packages/hud/src/loupe/createLoupe.ts:277 (createLoupe)
- scenario: Park a pixel loupe at 8× and double its window size via the public window.setBounds method. The window redraws without calling its onResize callback, leaving the last crop stretched across the larger lens. The lens should capture a wider area and preserve 8× magnification.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: crop invalidation depends on the pointer resize callback
- confidence: sure

## An off-pane aim repeats the pane's edge pixels
- where: packages/hud/src/loupe/pixelReadback.ts:69 (createPixelReadback)
- scenario: Pin the loupe to a colored object and pan it completely past the pane edge. Both the crop and single-pixel query clamp to the nearest edge. The lens reports the edge color and centers its picture on the edge even though the pin is outside the painted pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clamped readback coordinates also serve as the unclamped aim
- confidence: sure

## The remote pin target disappears on approach
- where: packages/hud/src/loupe/lensControls.ts:81 (addLensControls)
- scenario: Drag a pin from the dock to a point far from the loupe and release. The target can be seen while carrying it or when hovering near the loupe, but moving over the remote target itself leaves shown() false, so grabbable rejects the target. A visible target should remain available as the pointer approaches it.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/pinHandle.ts
- size: function
- cause: proximity considers the window but excludes the target
- confidence: sure

## A zoom callback can clear the press before pointer-up commits
- where: packages/hud/src/loupe/zoomTrack.ts:120 (createZoomTrack)
- scenario: Release a zoom drag on a different stop than the last delivered move. If onFactorChange hides or disposes the window in response to that last step, the window synchronously sends cancel and clears press. The pointer-up handler then reads press.edit and throws.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: press is dereferenced after a reentrant input callback
- confidence: sure

## Two view-backed loupes recurse while resolving their cameras
- where: packages/hud/src/loupe/vectorLens.ts:57 (createVectorLens)
- scenario: Create two loupes with the same SceneCanvasApi and draw a frame. Each excludes only its own view from viewAt. The registry resolves the other view's camera before testing containment, so resolving either loupe asks for the other camera, which asks for the first again, overflowing the stack even when the windows are apart.
- evidence: read
- severity: high
- fix: packages/core/src/canvas/viewRegistry.tsx
- size: design
- cause: derived view lookup has no exclusion for peer loupe cameras
- confidence: sure

## An interactive pixel loupe edits through a different camera from its picture
- where: packages/hud/src/loupe/vectorLens.ts:66 (createVectorLens)
- scenario: Enable the LoupeDemo's editing and pixel mode and aim over a CanvasView panel. The displayed pixels are a crop of the framebuffer, which can include neighboring views and chrome or lag one frame during pointer motion. Input still routes through an always-interactive vector view computed from the live aim and that panel's layers. A press can select an object that is absent from the displayed bitmap.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts
- size: design
- cause: interactive routing is independent of the mode and displayed capture
- confidence: sure

## Translucent pixels are multiplied by alpha twice in the magnified picture
- where: packages/hud/src/loupe/pixelReadback.ts:125 (createPixelReadback)
- scenario: Magnify a half-transparent red shape on a transparent canvas. The framebuffer supplies premultiplied red bytes around 128 at alpha 128, which are handed to createImageBitmap as straight ImageData. Rendering this bitmap multiplies the red contribution by alpha again, so the picture is darker than the source while the color sampler correctly unpremultiplies it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: premultiplied framebuffer bytes are interpreted as straight ImageData
- confidence: sure

## Picking can report a pixel different from the one displayed
- where: packages/hud/src/loupe/createLoupe.ts:277 (createLoupe)
- scenario: With a 200 px lens at 10× and DPR 1, a 20-device-pixel crop is painted with nearest sampling. Six CSS px to the right of center still shows the aim pixel, whose displayed cell starts at the lens center and spans 10 px. The click projects to aim + 0.6 px and the readback rounds to the next pixel. The pick should use the displayed bitmap's placement and pixels.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/pixelReadback.ts
- size: design
- cause: picking projects through live model coordinates independently of the displayed crop
- confidence: sure

## A small rectangular loupe piles mode caption glyphs at the track ends
- where: packages/hud/src/loupe/textAlong.ts:85 (textAlong)
- scenario: Resize a rectangular loupe to its supported 80 px minimum width. Its mode track is 24 px wide, while each 14 px caption is wider than its 12 px segment. Along-text positions before or after the track are clamped by track.at, piling characters at the endpoints in addition to the two captions overlapping.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/modeSwitch.ts, packages/hud/src/loupe/rimTracks.ts
- size: design
- cause: layout does not fit captions to available track length
- confidence: sure

## Clicking the blank gap between modes changes the mode
- where: packages/hud/src/loupe/modeSwitch.ts:46 (createModeSwitch)
- scenario: Click just to the pixel side of the empty separator between Vector and Pixel. The switch claims and activates Pixel even though its drawn band starts farther along the track. The separator should be outside both segments' active region.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hit testing ignores drawn segment padding
- confidence: sure

## Routing can aim a covered surface instead of the surface receiving input
- where: packages/hud/src/loupe/loupeRoutes.ts:50 (loupeAimActions)
- scenario: Install the same unbound HUD contribution on overlapping canvas surfaces, with the back surface installed first. Hover the visible front surface where the rectangles overlap. Insertion-order rectangle search selects the back surface, so its loupe moves while the visible one never receives the aim.
- evidence: read
- severity: medium
- fix: packages/loupe/src/actions.ts
- size: design
- cause: routing guesses the input surface from bounds instead of its dispatch origin
- confidence: sure

## A loupe created pinned in pixel mode can remain blank
- where: packages/hud/src/loupe/createLoupe.ts:298 (createLoupe)
- scenario: Create a loupe with mode 'pixel' and aimMode 'pinned' on a static canvas. The model owes a color sample but never marks the picture dirty during construction. The first watch check only takes a baseline, and pointer movements are ignored while pinned, so the lens can show a backdrop indefinitely until some later operation requests a capture.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no initial pixel capture is requested
- confidence: sure

## Color changes can leave the vector picture at the previous opacity
- where: packages/hud/src/loupe/createLoupe.ts:254 (createLoupe)
- scenario: Move a vector lens from blank canvas onto opaque content, then stop. Its requested frame draws at 35% using the previous null color. The landed-frame sampler updates the color, but if the optional consumer callback requests no further paint, the lens stays translucent until another redraw. The reverse transition can likewise leave an empty lens opaque.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draw reads a sampled value whose changes do not invalidate drawing
- confidence: sure

## The round loupe's pick API samples outside its visible circle
- where: packages/hud/src/loupe/createLoupe.ts:147 (createLensSurface)
- scenario: Call pick(p) for a point near a corner of a round window's contentRect. The model accepts the rectangular bounds and returns a color although the lens is clipped away there. The pick should return null for a point with no lens picture.
- evidence: read
- severity: low
- fix: packages/loupe/src/model.ts
- size: function
- cause: the model receives the lens rectangle without the painted shape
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

<!-- done: 17 findings, files read: 16 -->
