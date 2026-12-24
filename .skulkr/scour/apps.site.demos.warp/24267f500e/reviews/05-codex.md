## The PDF page divider moves to the wrong world coordinate in RTL
- where: apps/site/demos/PdfDemo.module.css:9 (.stage::after)
- scenario: Open the demo in an RTL document and widen its resizable stage. The fold is drawn 280 CSS pixels from the right while the export still splits at world x = 280 measured from the left. The preview divider should stay at the exported seam.
- evidence: read
- severity: low
- fix: apps/site/demos/PdfDemo.module.css
- size: line
- cause: logical inline offset for a physical world coordinate
- confidence: sure

## The diagram plots a vertical chroma segment when the peak reaches a lightness endpoint
- where: apps/site/demos/PerceptualColorSlidersDemo.tsx:202 (PerceptualColorSlidersDemo)
- scenario: Drag the upper lightness thumb to 0.60 with the lower thumb still at 0.16. The peak and top markers now both sit at L = 0.60 with different C values. The plotted outline joins them vertically, but chromaAt returns only the top chroma at L = 0.60 and approaches the peak chroma just below it. The displayed curve and sampled ramp should agree at the endpoint.
- evidence: read
- severity: medium
- fix: apps/site/demos/PerceptualColorSlidersDemo.tsx
- size: function
- cause: clamped peak coincides with an endpoint
- confidence: sure

## The axis sliders cannot represent zoom values produced by the canvas
- where: apps/site/demos/PerAxisZoomDemo.tsx:28 (AxisScale)
- scenario: Zoom in over the canvas until its default clamp of 8. Both axis controls receive 8 as their controlled value but advertise a maximum of 4. A slider adjustment can jump back into its narrower range. The controls and the canvas should use the same bounds, including when Fit sets the view.
- evidence: read
- severity: medium
- fix: apps/site/demos/PerAxisZoomDemo.tsx
- size: function
- cause: separate slider, viewport, and fit zoom bounds
- confidence: sure

## Mesh Off leaves foldover annotations on the solver canvas
- where: apps/site/demos/PinWarpSolverLabDemo.tsx:66 (SolverTrial)
- scenario: Drag a pin until the solver reports turned-over triangles, or scrub to a step with foldovers, then choose Mesh Off. The mesh layer stops painting, but the independently mounted backward layer still draws rings at triangle centroids and highlights backward outline stretches. Off should hide the mesh annotations while leaving the solver readout available.
- evidence: read
- severity: medium
- fix: apps/site/demos/pinWarpSolverLab/meshLayer.ts
- size: line
- cause: visibility mode applied to only one of two visualization layers
- confidence: sure

## The PDF preview and exported page extents diverge after resizing
- where: apps/site/demos/PdfDemo.tsx:59 (PdfDemo)
- scenario: Widen the stage, then move a shape wholly to the right of world x = 560. The shape is visible in the displayed right half, but will be absent from both exported pages since PAGES still stops at x = 560 and the preview only marks the interior seam. Keep the page extents visible during resizing or derive the export regions from the preview.
- evidence: read
- severity: medium
- fix: apps/site/demos/PdfDemo.tsx, apps/site/demos/PdfDemo.module.css
- size: function
- cause: resizable preview with unmarked fixed export extents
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
