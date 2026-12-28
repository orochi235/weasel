## Glass mode cannot sample its own aim
- where: packages/hud/src/loupe/createLoupe.ts:148 (createLensSurface)
- scenario: Construct a vector HUD loupe with aimMode set to glass and a source layer painting an opaque color under its center. The model puts the aim at the content rectangle's center, but the window claims or passes that same point, so the surface reports it covered. Color sampling and pick() reject it, leaving a new loupe permanently in its empty-color translucent state.
- evidence: read
- severity: medium
- size: design
- cause: self-coverage rule also applies to the glass aim
- confidence: sure

## Cancelling a pin drag changes Glass to Follow
- where: packages/hud/src/loupe/pinHandle.ts:64 (createPinHandle)
- scenario: Start the loupe in glass mode, drag its docked pin onto the canvas, then cancel. The drag sets pinned mode, but the edit stored Follow as its original value because Glass has no pin. Cancellation changes the mode to Follow instead of restoring Glass.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/lensControls.ts
- size: function
- cause: edit snapshot conflates both unpinned aim modes
- confidence: sure

## Source color is sampled through the magnified camera
- where: packages/hud/src/loupe/vectorLens.ts:78 (createVectorLens.exactAt)
- scenario: Use a source layer whose draw function emits a one-pixel screen-space mark at a fixed coordinate and aim at that mark. The normal source paint draws it under the aim, but the exact sample draws with the inner view and queries the lens center instead of the original screen coordinate. It can report empty or a different color despite the documented canvas-camera sample. Layers with view-dependent detail also receive the magnified scale.
- evidence: read
- severity: medium
- size: function
- cause: source sampling uses lens camera and coordinates
- confidence: sure

## WebGPU vector picks can read only the aim pixel
- where: packages/hud/src/loupe/loupeFrames.ts:39 (watchLoupeFrames)
- scenario: Open a hosted vector loupe with no source override on WebGPU, aim at an opaque patch, wait for its color, then click inside the lens far enough from center that the corresponding source point is another device pixel. The frame watcher has cached just the aim pixel. The synchronous framebuffer sampler returns null for the clicked point and onPick never fires, although the lens shows opaque content there.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/pixelReadback.ts
- size: design
- cause: vector framebuffer cache covers one pixel
- confidence: sure

## Dragging a rectangular loupe to the workspace bottom hides every ring control
- where: packages/hud/src/loupe/rimTracks.ts:34 (rimTrackIn)
- scenario: Use a rectangular loupe with its default controls and drag the window down until its bottom is flush with the canvas. Both tracks are centered 14 px below the window, with a 10 px half-band. Even the pin's 12 px hit radius lies entirely below the canvas. The window is within its normal drag range, but zoom, mode and pin are all unreachable there.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/createLoupe.ts, packages/hud/src/loupe/lensControls.ts
- size: design
- cause: window placement does not reserve control space
- confidence: sure

## A second drag can keep the first drag's aim lock
- where: packages/hud/src/loupe/aimInput.ts:29 (lensAimInput)
- scenario: Hover inside an interactive loupe, press and drag out into the canvas, and release there. Press again at that point without moving between release and press, then drag on the canvas. The dispatcher's release updates its hover bookkeeping without sending an unheld aim. The second drag inherits the first drag's holding flag and the lens stays frozen even though the new press starts outside it.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/loupeRoutes.ts
- size: design
- cause: press boundaries inferred solely from move events
- confidence: sure

## A parked aim misses panel camera changes
- where: packages/hud/src/loupe/createLoupe.ts:249 (createLoupe.content)
- scenario: Aim a hosted loupe at a CanvasView panel containing colored artwork and stop moving the pointer. Change the panel's view programmatically so a different colored object is under the aim, while leaving the root view and scene version unchanged. Vector rendering follows the panel view, but the reported color stays on the old object. In pixel mode the cached magnification also stays old. The watcher only records the HUD's root view.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/contentWatch.ts, packages/hud/src/loupe/vectorLens.ts
- size: function
- cause: camera observation omits the aimed view
- confidence: sure

## A pixel loupe can show a stale capture after a device pixel ratio change
- where: packages/hud/src/loupe/loupeFrames.ts:48 (watchLoupeFrames)
- scenario: Park a pixel loupe at a fixed aim and move the browser between screens with different device pixel ratios while keeping the canvas's CSS size, the scene version and camera fixed. The backing store is repainted at the new density, but the loupe's CSS dimensions and the watch key are unchanged, so it continues drawing the old-density bitmap and picking from its old pixels.
- evidence: read
- severity: medium
- fix: packages/hud/src/loupe/contentWatch.ts, packages/hud/src/loupe/createLoupe.ts
- size: function
- cause: readback invalidation excludes backing-store geometry
- confidence: sure

## The last half device pixel inside the canvas reports no aim color
- where: packages/hud/src/loupe/pixelReadback.ts:144 (createPixelReadback.pixel)
- scenario: On a 1× opaque 400 px canvas, aim at x = 399.75, well away from the loupe itself. The device-point conversion rounds to 400 while the one-pixel region is clamped to column 399. Their intersection has zero width, so the loupe reports null for a point still inside the visible final column. The same error occurs just above the bottom edge.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/readback.ts
- size: function
- cause: nearest integer rounding used for pixel containment
- confidence: sure

## Empty space in a round lens can use its rectangular input view
- where: packages/hud/src/loupe/vectorLens.ts:64 (createVectorLens)
- scenario: Use the default round shape with interactive enabled and click a corner of the lens content rectangle outside the circle, where the main canvas is still visible. The HUD window does not claim this point, but the registered interactive CanvasView contains it. The click routes into the magnified view and can select an object other than the one visibly under the pointer.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/canvasViewProps.ts, packages/core/src/canvas/CanvasView.tsx
- size: design
- cause: rectangular input region has no circular containment check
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

<!-- done: 10 findings, files read: 17 -->
