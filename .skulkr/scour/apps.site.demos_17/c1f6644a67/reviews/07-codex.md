# apps.site.demos.part6_1 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: tool reflection, transforms, trial clocks, path and tween labs, UI input and logic, and vertex colors.

## Findings

1. **The vertex-color demo's OKLCh control only changes the cycle.** The checkbox is presented alongside Cycle, Tween and Stagger without identifying which operation it affects (`apps/site/demos/VertexColorAnimationDemo.tsx:89`). Only the cycle passes the selected interpolation space. Tween and Stagger both omit it even though their helper options accept it (`VertexColorAnimationDemo.tsx:47`, `:77`, and `packages/animator/src/colorHelpers.ts:22`, `:155`). A user who enables OKLCh to compare a tween or stagger still sees the default interpolation.
