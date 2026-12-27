## Copy refusal is lost when the clipboard promise rejects
- where: packages/loupe/src/actions.ts:122 (createLoupeCopyAction)
- scenario: A consumer wires `write: (hex) => navigator.clipboard.writeText(hex).then(() => true)`. The browser denies clipboard permission, so the promise rejects. The action never calls `refused` with the hex and leaves an unhandled rejection.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: only clipboard fulfillment is handled
- confidence: sure

## The combined pick action calls dropping with the wrong receiver
- where: packages/loupe/src/actions.ts:237 (createLoupeActions)
- scenario: A host implements `dropping() { return this.eyedropperEnabled; }` on its input object. The combined action copies the method to a new object with no `eyedropperEnabled` field. Even with the eyedropper enabled, clicks fall through to the active tool.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: unbound input method
- confidence: sure

## Reading a restored pin's color does not settle its pending sample
- where: packages/loupe/src/model.ts:239 (createLoupeModel)
- scenario: A frameless host hides its lens, calls `holdPin` with a saved pin, shows the lens, and reads `model.color` to draw the readout. The getter returns the previous color or null indefinitely even though the restored point is now visible. The documented next-call settlement only runs in selected methods.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: getters bypass pending-sample settlement
- confidence: sure

## The first clean capture after a tainted frame can still be unreadable
- where: packages/loupe/src/canvasSource.ts:216 (createCanvasSource.capture)
- scenario: A retained canvas captures an image without CORS, then the producer resets the canvas by assigning its current width and draws clean content at the same dimensions. If the snapshot was only displayed or nobody probed it yet, the next capture reuses the tainted snapshot. Pixel reads return null for the clean frame until another capture, which may never come on a draw-on-demand canvas.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: snapshot reuse relies on prior probe to detect origin taint
- confidence: sure

## The compositor skips layers that can still change a color byte
- where: packages/loupe/src/sampler.ts:43 (compositeOver, createSampler)
- scenario: Composite straight RGBA layers top-down with black at alpha 254, red channel 254 at alpha 128, then opaque black. The first two layers cross the early-exit threshold and produce red byte 1. Including the bottom layer yields red byte 0 because premultiplied red is 32512/65025 and the final alpha is 1. The sampler and the standalone compositor both skip the bottom layer even though it changes the answer.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: rounded alpha used to infer exact opacity
- confidence: sure

## A square corner can intersect a round outline without overlap being reported
- where: packages/loupe/src/reticle.ts:58 (outlinesOverlap)
- scenario: A square spans (-10,-10) to (10,10), and a disc of radius 2 is centered at (11,11). The disc contains the corner (10,10), but the function compares the disc against the square's inscribed circle and returns false.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: mixed shapes tested as two ellipses
- confidence: sure

## Round outlines that touch between samples are reported as separate
- where: packages/loupe/src/reticle.ts:47 (ellipseReaches)
- scenario: Two radius-10 circles centered at (0,0) and (12,16) touch at (6,8). Neither center is inside the other circle and none of the 64 rim samples hits that point. The public overlap predicate returns false despite including touching edges in its contract.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: discrete rim sampling misses contact
- confidence: sure

## Glass mode changes the aim without updating the readout
- where: packages/loupe/src/model.ts:261 (createLoupeModel.setAimMode)
- scenario: On a surface with a separately composited lens and a synchronous sampler, aim at a red point while the lens is centered on blue. Switch to Glass. The aim and the picture change to blue, but the readout stays red while `pick()` returns blue. The switch requests a redraw without sampling or queuing a sample.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: aim-mode change bypasses the sampling path
- confidence: sure

## A pending pin sample can let a pick run after disposal
- where: packages/loupe/src/model.ts:228 (createLoupeModel)
- scenario: On a frameless surface, restore a pin while hidden, show the surface, then call `pick()`. The pending sample invokes `onColorChange`. If the host disposes the model in that callback, the outer `pick()` still reads the surface and invokes `onPick` after teardown.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: lifetime checked only before a reentrant callback
- confidence: sure

## A hover can publish a color after the loupe callback disposes the eyedropper
- where: packages/loupe/src/eyedropper.ts:71 (createEyedropperModel.hover)
- scenario: An eyedropper shares a synchronous loupe. The loupe's color callback closes the picker and disposes it as the pointer moves onto a new color. The interrupted hover resumes, reads the source and publishes a new eyedropper color after disposal.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: hover calls the loupe before establishing and checking hover validity
- confidence: sure

## A failed first retain can leave a captured frame with zero readers
- where: packages/loupe/src/canvasSource.ts:259 (createCanvasSource.retain)
- scenario: The first retain triggers an on-demand redraw that captures the base canvas and then throws while painting an overlay. Retain throws and decrements the reader count to zero, but `frame()` still returns the snapshot and no release handle exists to clear it.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: exception rollback skips last-reader cleanup
- confidence: sure

## A frame can discard a new pin requested by its color callback
- where: packages/loupe/src/model.ts:211 (createLoupeModel)
- scenario: A framed painter lands the first sample for pin A. Its `onColorChange` handler moves the lens to a saved pin B via `holdPin`, which queues a sample for the next frame. The original frame clears the pending flag after the callback, so the readout keeps A's color even after B paints.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: consumption clears a newer pending sample
- confidence: sure

## Files read

packages/loupe/src/actionParamSchema.ts
packages/loupe/src/actions.ts
packages/loupe/src/aim.ts
packages/loupe/src/canvasSource.ts
packages/loupe/src/eyedropper.ts
packages/loupe/src/geometry.ts
packages/loupe/src/imageSize.ts
packages/loupe/src/index.ts
packages/loupe/src/model.ts
packages/loupe/src/pbt.fixture.ts
packages/loupe/src/reticle.ts
packages/loupe/src/sampler.ts
packages/loupe/src/zoomStops.ts

<!-- done: 12 findings, files read: 13 -->
