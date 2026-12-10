# apps.site.demos.part4_2 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: plot, pose, preference, presentation, and quadtree demos.

## Findings

1. **A failed plot sample load leaves a blank stage with no error message.** Plot Kinds starts the Mermaid reader in an effect and handles only a successful result (`apps/site/demos/PlotKindsDemo.tsx:25`). A rejected read leaves the data unset and escapes as an unhandled rejection. The stage only renders a chart once data exists and has no failure state (`:35`), so the selected kind remains visible with an empty stage.
