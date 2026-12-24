## The PDF fold marker grows beyond the exported pages
- where: apps/site/demos/PdfDemo.module.css:9 (.stage::after)
- scenario: Drag the stage's bottom handle down from 260 px and move a shape over the newly exposed area. The dashed fold still spans the entire stage, implying those extra rows belong to the two pages, but Write PDF crops both pages at world y = 260. The page marker should stop at the export boundary.
- evidence: read
- severity: low
- fix: apps/site/demos/PdfDemo.tsx
- size: line
- cause: fold height tied to resizable stage
- confidence: sure

## The hue gradient previews the initial peak chroma after it changes
- where: apps/site/demos/PerceptualColorSlidersDemo.tsx:246 (PerceptualColorSlidersDemo)
- scenario: Switch to conservative mode, which clamps peak chroma to 0.11, or drag P to zero. The hue track still previews chroma 0.16 at the same lightness, while the corresponding output colors use the edited chroma. The hue track should sample the current ramp.
- evidence: read
- severity: medium
- size: line
- cause: hard-coded peak chroma
- confidence: sure

## The plotted chroma peak takes a different value from the ramp at an endpoint
- where: apps/site/demos/PerceptualColorSlidersDemo.tsx:113 (ChromaCurveDiagram)
- scenario: Drag the light endpoint to L = 0.60 with the dark endpoint still at 0.16. The clamped peak and T both land at 0.60. The diagram draws P at chroma 0.16 and connects it to T at 0.04 with a vertical segment, although chromaAt(0.60) returns only 0.04. The plotted function should use the same endpoint rule as the ramp, or the controls should keep the peak strictly inside the range.
- evidence: read
- severity: medium
- size: function
- cause: clamped peak plotted independently of endpoint precedence
- confidence: sure

## Fit can set an axis to a scale its slider cannot represent
- where: apps/site/demos/PerAxisZoomDemo.tsx:29 (AxisScale)
- scenario: Resize the stage to its 120 px minimum width, select contain, and click Fit. With 16 px padding per side, the fitted scale is 0.22 for a 400 px shape, below the slider's 0.25 minimum. The rendered view and field output show a scale the interactive control cannot select. The fit, viewport gestures and slider should share a supported range.
- evidence: read
- severity: medium
- size: function
- cause: slider bounds differ from viewport zoom bounds
- confidence: sure

## Mesh Off leaves mesh diagnostics on the canvas
- where: apps/site/demos/PinWarpSolverLabDemo.tsx:65 (SolverTrial)
- scenario: Scrub the squashed disc to Step 2, where triangles are turned over, then choose Mesh Off. The triangle mesh disappears, but its magenta rings and highlighted backward edges remain because the backward layer is still mounted and ignores the display setting. Off should hide those mesh overlays while keeping the solver readout available.
- evidence: read
- severity: low
- fix: apps/site/demos/pinWarpSolverLab/meshLayer.ts
- size: line
- cause: mesh visibility only applied to one layer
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
