# apps.site.demos.part4_1 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: PDF demo, per-axis zoom, perceptual color controls, and pin and plane warp labs.

## Findings

1. **The lightness slider can move both endpoints to one side of the fixed chroma peak.** The demo fixes the peak at lightness 0.65 while allowing its ordered range endpoints to move past that value (`apps/site/demos/PerceptualColorSlidersDemo.tsx:193`, `:246`). Its graph plots that peak outside the selected range, while the swatch evaluator abruptly clamps to the endpoint chroma at the boundary (`packages/paint/src/chromaCurve.ts:21`). The plotted ramp and sampled swatches can therefore disagree about how chroma reaches an endpoint.
