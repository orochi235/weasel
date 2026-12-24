## The PDF page divider stays fixed when the canvas view moves
- where: apps/site/demos/PdfDemo.module.css:13 (stage::after)
- scenario: Resize the DemoStage below 280 CSS pixels and the divider falls outside the canvas. The overlay uses a fixed CSS offset while the page split is at world x = 280. The divider should track the projected page boundary as the stage and view change.
- evidence: read
- severity: low
- fix: apps/site/demos/PdfDemo.tsx
- size: function
- cause: world coordinate used as an overlay offset
- confidence: sure

## Wheel zoom can put the axis sliders outside their declared range
- where: apps/site/demos/PerAxisZoomDemo.tsx:29 (AxisScale)
- scenario: Cmd/Ctrl-wheel in until the view reaches scale 8. The field reports 8.00 and the thumb receives 8 even though its maximum is 4. The view and its controls should use compatible limits. The same mismatch occurs below 0.25 when zooming out.
- evidence: read
- severity: medium
- size: function
- cause: slider limits differ from viewport zoom limits
- confidence: sure

## The hue track keeps displaying saturated colors after the ramp becomes neutral
- where: apps/site/demos/PerceptualColorSlidersDemo.tsx:246 (PerceptualColorSlidersDemo)
- scenario: Move all three chroma thumbs to zero. Every swatch is gray for every hue, but the hue slider track still shows colors at chroma 0.16. The hue preview should reflect the current ramp's chroma.
- evidence: read
- severity: low
- size: line
- cause: hard-coded preview chroma
- confidence: sure

## Moving the lightness range past the peak makes the plotted peak disagree with the swatches
- where: apps/site/demos/PerceptualColorSlidersDemo.tsx:202 (PerceptualColorSlidersDemo)
- scenario: Add an index at 0 and move the light endpoint below 0.65. The diagram plots a peak and a top with different chromas at the same lightness. The swatch at index 0 uses the top chroma, while samples immediately below that lightness tend to the peak chroma. The plotted curve and ramp should agree on a single endpoint value.
- evidence: read
- severity: medium
- size: function
- cause: peak clamped onto an endpoint with a different chroma
- confidence: sure

## Mesh Off leaves the backwards-outline overlay visible
- where: apps/site/demos/PinWarpSolverLabDemo.tsx:65 (SolverTrial)
- scenario: On the squashed disc, scrub back to Step 2 to show folded triangles, then choose Mesh Off. The mesh layer stops drawing but the independently mounted backwards layer still rings triangles and marks the reversed outline. Off should hide the mesh annotations while the solver panel stays usable.
- evidence: read
- severity: low
- fix: apps/site/demos/pinWarpSolverLab/meshLayer.ts
- size: line
- cause: display mode gates only the mesh layer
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
