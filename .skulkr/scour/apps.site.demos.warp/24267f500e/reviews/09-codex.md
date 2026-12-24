## Shrinking the PDF stage hides artwork that still goes into the export
- where: apps/site/demos/PdfDemo.tsx:63 (PdfDemo)
- scenario: Drag the stage's right resize handle left of the fold, then write the PDF. The right page and part of the left page disappear from the preview, while the PDF still exports the original two 280 × 260 regions. The preview should keep both export regions visible through a resize.
- evidence: read
- severity: medium
- fix: apps/site/demos/PdfDemo.module.css
- size: function
- cause: resizable viewport with fixed export regions and an unscaled fold
- confidence: sure

## Fit and wheel zoom can put the axis sliders outside their ranges
- where: apps/site/demos/PerAxisZoomDemo.tsx:29 (AxisScale)
- scenario: Shrink the stage to 120 px wide and use Contain Fit. With 16 px padding on each side, the 400 px image fits at 0.22, below the sliders' 0.25 minimum. Cmd/Ctrl+wheel can also reach the canvas default maximum of 8, above the sliders' maximum of 4. The field output reports the actual scale while the thumb is at its limit. The controls should represent all scales the demo can set.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: slider limits differ from fit and viewport zoom limits
- confidence: sure

## The chroma diagram shows a peak at a lightness where the ramp uses an endpoint
- where: apps/site/demos/PerceptualColorSlidersDemo.tsx:202 (PerceptualColorSlidersDemo)
- scenario: Drag the light thumb down to 0.60 and add index 0. The diagram draws both P at C=0.16 and T at C=0.04 at L=0.60, with a vertical segment between them. The swatch at index 0 uses T because chromaAt checks the upper endpoint first, while swatches immediately below it approach P. The plot and ramp should agree on a single chroma at each lightness.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: peak clamp permits coincident lightness knots with different chroma
- confidence: sure

## Hue track keeps showing the initial chroma after the peak changes
- where: apps/site/demos/PerceptualColorSlidersDemo.tsx:246 (PerceptualColorSlidersDemo)
- scenario: With the initial L range, drag P to zero. The diagram's peak becomes gray at every hue, but the hue track keeps showing saturated colors because it samples C=0.16. Its preview should use the current peak chroma.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hue preview uses a separate chroma constant
- confidence: sure

## Mesh Off leaves the turned-over triangles' overlay on screen
- where: apps/site/demos/PinWarpSolverLabDemo.tsx:66 (SolverTrial)
- scenario: Pick the squashed disc and scrub back to Step 2 where triangles are turned over, then switch Mesh to Off. The mesh fill and wire disappear, but the magenta rings and heavy outline segments still mark the mesh's inverted triangles. Off should hide those annotations while the solver readout continues to work.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mesh visibility controls the mesh layer alone
- confidence: sure

## Files read

apps/site/demos/PathPoseDemo.tsx
apps/site/demos/PathSnapLabDemo.tsx
apps/site/demos/PdfDemo.module.css
apps/site/demos/PdfDemo.tsx
apps/site/demos/PerAxisZoomDemo.module.css
apps/site/demos/PerAxisZoomDemo.tsx
apps/site/demos/PerceptualColorSlidersDemo.module.css
apps/site/demos/PerceptualColorSlidersDemo.tsx
apps/site/demos/PinWarpLabDemo.tsx
apps/site/demos/PinWarpSolverLabDemo.tsx
apps/site/demos/PlaneWarpLabDemo.tsx
<!-- done: 5 findings, files read: 11 -->
