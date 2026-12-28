## Pixel-mode interaction uses the vector camera
- where: packages/hud/src/loupe/vectorLens.ts:67 (createVectorLens)
- scenario: Switch an interactive lens to Pixel and drag over its picture after the crop has settled. The view still routes the drag through the live vector camera. Over a panel with its own camera, that can edit panel content even when the pixel crop shows framebuffer overlays or a different point due to crop snapping. Input should follow the displayed picture or pass through the pixel lens.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts
- size: design
- cause: view routing never checks the display mode
- confidence: sure

## Exact aim color uses the magnified raster scale
- where: packages/hud/src/loupe/vectorLens.ts:84 (createVectorLens)
- scenario: Aim a vector loupe with source layers at the antialiased edge of a stroke at 8×. The color callback samples the lens center using the magnified view and the lens dimensions. It can report an opaque stroke or an empty pixel where a sample through the source canvas's own camera would report partial coverage, contrary to the aim-color contract.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts, packages/hud/src/loupe/loupeColors.ts
- size: function
- cause: aim sampling and glass sampling share the magnified view
- confidence: sure

## A round interactive lens takes presses outside its visible glass
- where: packages/hud/src/loupe/vectorLens.ts:64 (createVectorLens)
- scenario: In an interactive round loupe, press in the upper-left corner of its content rectangle, outside the window circle. The HUD paints no lens there and the window claims no press, but the rectangular view catches it and hit-tests the magnified world. The press should go to the uncovered canvas.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasViewProps.ts, packages/core/src/canvas/CanvasView.tsx
- size: design
- cause: circular clipping only applies to painting
- confidence: sure

## Controls keep the proximity state of the window's old position
- where: packages/hud/src/loupe/lensControls.ts:58 (addLensControls)
- scenario: Move the pointer beside a loupe until its controls appear, then call the public window.setBounds to move it across the canvas while the pointer stays still. The controls move with the window but stay visible until the next pointer report. Moving the window toward a stationary pointer has the inverse problem.
- evidence: read
- severity: low
- size: function
- cause: proximity is recomputed only on pointer input
- confidence: sure

## WebGPU vector picks cannot read off-center colors
- where: packages/hud/src/loupe/loupeFrames.ts:40 (watchLoupeFrames)
- scenario: Use a WebGPU canvas with a vector loupe backed by views and no explicit source, let its aim settle, then click a visibly colored point in the glass several source pixels from its center. The vector pick back-projects to that point, but the WebGPU reader only cached the single aim pixel. The pick returns null and never reports the visible color.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts, packages/hud/src/loupe/pixelReadback.ts
- size: design
- cause: point picks share the asynchronous aim-only cache
- confidence: sure

## A failed WebGPU aim read is never retried for a parked lens
- where: packages/hud/src/loupe/loupeFrames.ts:38 (watchLoupeFrames)
- scenario: Park a vector loupe without source on a WebGPU canvas and let a readback fail during a backend transition. Whether the reader returns no promise or the copy rejects, the wanted flag has already cleared. Subsequent frames with the same aim, camera and content version leave the readout empty or stale until the user moves the aim or refreshes.
- evidence: read
- severity: low
- fix: packages/hud/src/loupe/pixelReadback.ts
- size: function
- cause: failed reads consume the refresh request
- confidence: likely

## Pixel Glass captures its own window
- where: packages/hud/src/loupe/pixelReadback.ts:169 (createPixelReadback)
- scenario: Set a visible loupe to Pixel and Glass. Its aim is the window's center, so the post-paint crop reads the backdrop and any previous bitmap painted there by the loupe. The lens should magnify the artwork underneath its center, as Glass mode promises.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts, packages/hud/src/loupe/loupeFrames.ts
- size: design
- cause: framebuffer capture includes the glass overlay
- confidence: sure

## Moving a Pixel Glass lens leaves its capture at the old position
- where: packages/hud/src/loupe/loupeFrames.ts:49 (watchLoupeFrames)
- scenario: Enable Pixel and Glass, then drag the window by its grip or move it with window.setBounds without changing its size. The model's aim moves to the new center, but no camera, content, or captured-size change asks for a read. The bitmap stays frozen at the old position after the move.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts
- size: function
- cause: capture invalidation omits changes to the resolved aim
- confidence: sure

## Canceling a pin drag from Glass changes the aim to Follow
- where: packages/hud/src/loupe/pinHandle.ts:63 (createPinHandle)
- scenario: Set aim mode to Glass, drag the docked pin onto the canvas until it previews a pinned aim, then cancel the gesture. The edit saved Follow as its rollback value because Glass is unpinned. The restored lens follows the pointer instead of showing the content under its own center.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/lensControls.ts
- size: function
- cause: rollback collapses every unpinned mode to Follow
- confidence: sure

## Consecutive presses can reuse the previous drag's aim lock
- where: packages/hud/src/loupe/aimInput.ts:29 (lensAimInput)
- scenario: With an interactive loupe, drag from the canvas into the lens, release there, then immediately press again and drag outside the lens without an unpressed mouse move. The dispatcher does not send an unheld hover on release. The second drag reuses the first drag's unlocked state, so its aim moves even though the press began in the glass.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/loupeRoutes.ts, packages/loupe/src/actions.ts
- size: design
- cause: press state inferred from hover reports with no release signal
- confidence: sure

## The first touch on a hidden ring control passes through
- where: packages/hud/src/loupe/lensControls.ts:58 (addLensControls)
- scenario: On a touch canvas with no prior pointer move, tap the loupe's pin dock or mode switch. The dispatcher hit-tests on pointerdown before any loupe aim report, so the controls are hidden and the underlying canvas takes the press. Pointer release does not send the aim report either. This contradicts the control's documented press-to-show behavior for touch.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/loupeRoutes.ts
- size: design
- cause: proximity is driven by hover and never sees a stationary touch press
- confidence: sure

## Readback skips the last half pixel of a pane
- where: packages/hud/src/loupe/pixelReadback.ts:142 (createPixelReadback)
- scenario: At 1× device density, aim at x=99.75 inside a 100px-wide pane, as a fractional pointer coordinate or a pin after a pan can do. The rounded device point is column 100, outside the crop clamped to columns 0–99. The single-pixel read returns null for the visible last column.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/readback.ts
- size: function
- cause: device pixel lookup rounds up across the pane boundary
- confidence: sure

## Vector picks use the new camera before the new picture is drawn
- where: packages/hud/src/loupe/vectorLens.ts:80 (createVectorLens)
- scenario: With a vector source and a settled frame, call setFactor and immediately call pick(p) at an off-center point inside the glass. Sampling combines the last frame context with the new factor and view, so it can return a different shape's color before the glass changes. pick(p) promises the color the glass is showing.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts
- size: function
- cause: sampled projection is computed from live model state
- confidence: sure

## An explicit source can reintroduce layers hidden by the aimed-at panel
- where: packages/hud/src/loupe/vectorLens.ts:69 (createVectorLens)
- scenario: Give the loupe a source containing scene layers A and B and aim it at a CanvasView that shows only A. The loupe's layers selector returns the full source regardless of the followed stack passed to it. The glass can paint and select B even though the panel hides it. The source option is documented as narrowing what the lens paints.
- evidence: read
- severity: medium
- size: line
- cause: the source selector replaces the followed stack
- confidence: sure

## A vector Glass lens rejects picks even with exact source layers
- where: packages/hud/src/loupe/createLoupe.ts:149 (createLensSurface)
- scenario: Start a vector loupe with a source and Glass aim over a colored shape. Calling pick at the center returns null because the source point is under the glass itself. The same blanket coverage check also prevents the aim color from sampling, even though the offscreen source raster can answer independently of the overlay.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/loupeColors.ts, packages/loupe/src/model.ts
- size: design
- cause: framebuffer self-sampling guard also blocks exact sampling
- confidence: sure

## The zoom labels overlap at supported window sizes
- where: packages/hud/src/loupe/zoomTrack.ts:89 (createZoomTrack)
- scenario: Resize a rectangular loupe to 100 CSS px wide with the default seven stops. The usable track is 56 px, putting labels about 9 px apart. All seven factors are drawn at the full label size, so adjacent values such as 32× and 64× overlap and are hard to read.
- evidence: read
- severity: low
- size: function
- cause: labels are placed without checking available spacing
- confidence: sure

## A parked loupe does not invalidate readback when its shared pane moves
- where: packages/hud/src/loupe/loupeFrames.ts:29 (watchLoupeFrames)
- scenario: Park a pixel loupe on a shared-canvas pane, then reposition the pane without changing its size, scene version, or camera. The pane's surface rect now points at different framebuffer coordinates, but the watcher sees none of the changes it tracks and keeps its previous bitmap. This also leaves the WebGPU aim cache keyed to the old device region.
- evidence: read
- severity: low
- fix: packages/hud/src/loupe/pixelReadback.ts, packages/hud/src/loupe/createLoupe.ts
- size: function
- cause: readback invalidation omits the framebuffer region
- confidence: likely

## A vector pick can return canvas chrome that the glass does not show
- where: packages/hud/src/loupe/createLoupe.ts:319 (createLoupe)
- scenario: On WebGL, attach a vector loupe with views and no explicit source. Put an opaque HUD widget over artwork near the aim, then click that artwork where the glass redraws it without the widget. The click samples the original framebuffer under the widget and returns the widget's color. The aim readout documents framebuffer sampling in this configuration, but a glass pick promises the color shown inside the window.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/vectorLens.ts, packages/hud/src/loupe/loupeColors.ts
- size: function
- cause: glass picks use the aim readout's framebuffer fallback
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

<!-- done: 18 findings, files read: 17 -->
