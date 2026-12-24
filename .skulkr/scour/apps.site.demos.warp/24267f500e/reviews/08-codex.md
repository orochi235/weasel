## The PDF fold marker extends beyond the exported page area after resizing
- where: apps/site/demos/PdfDemo.module.css:9 (.stage::after)
- scenario: Drag the stage's bottom resize handle down. The dashed fold extends to the new bottom edge and the editable canvas shows content below world y=260, but Write PDF still clips both pages at y=260. An object dragged into that visible area can disappear from both pages. The fold should mark the actual page extent.
- evidence: read
- severity: low
- fix: apps/site/demos/PdfDemo.tsx
- size: function
- cause: stage-relative fold extent with fixed export bounds
- confidence: sure

## Fit can set a zoom below the axis sliders' minimum
- where: apps/site/demos/PerAxisZoomDemo.tsx:62 (PerAxisZoomDemo)
- scenario: Resize the stage to 120 px wide and click Fit in contain mode. With 16 px padding on each side the 400-unit shape fits at 0.22, below the sliders' minimum of 0.25. The canvas and text output use 0.22 while the controls cannot select that value. The view and its controls need a shared range.
- evidence: read
- severity: low
- fix: apps/site/demos/PerAxisZoomDemo.tsx
- size: function
- cause: independent fit and slider zoom limits
- confidence: sure

## The color diagram plots an endpoint peak the swatches cannot sample
- where: apps/site/demos/PerceptualColorSlidersDemo.tsx:202 (PerceptualColorSlidersDemo)
- scenario: Lower the light thumb to 0.60 and add index 0. The plot places P and T at L=0.60 and draws a vertical segment between their different chromas. The swatch at that lightness uses cTop, while adjacent swatches approach cPeak. The diagram labeled C as function of L should show the same single-valued ramp the swatches evaluate.
- evidence: read
- severity: medium
- fix: apps/site/demos/PerceptualColorSlidersDemo.tsx
- size: function
- cause: peak clamped onto a separately colored endpoint
- confidence: sure

## The hue track keeps its initial chroma when the ramp peak changes
- where: apps/site/demos/PerceptualColorSlidersDemo.tsx:246 (PerceptualColorSlidersDemo)
- scenario: Leave L at its default range and drag P down to zero. The palette's peak sample becomes achromatic, while the hue track still previews saturated colors at chroma 0.16. The hue preview should follow the current peak setting.
- evidence: read
- severity: low
- fix: apps/site/demos/PerceptualColorSlidersDemo.tsx
- size: line
- cause: fixed initial chroma in the hue preview
- confidence: sure

## Mesh Off leaves mesh diagnostics painted over the warped shape
- where: apps/site/demos/PinWarpSolverLabDemo.tsx:66 (SolverTrial)
- scenario: Drag a pin until a triangle turns over, then set Mesh to Off. The mesh fill and wire disappear but magenta rings and heavy outline segments persist. Mesh Off should hide the mesh-derived annotations as well.
- evidence: read
- severity: low
- fix: apps/site/demos/pinWarpSolverLab/meshLayer.ts
- size: line
- cause: display mode checked by only one of the two layers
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
