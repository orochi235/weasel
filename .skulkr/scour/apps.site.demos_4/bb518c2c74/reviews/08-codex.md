# apps.site.demos.part2_2 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: site demos from Geom through Kernel3d, including gesture input, HUDs, history, and ingestion.

## Findings

1. **The gesture pad can stay engaged after it loses pointer capture.** The pad records the press after taking capture and rejects another press while that record is present (`apps/site/demos/GestureGrammarDemo.tsx:184`). Its cleanup handles pointer-up and pointer-cancel but does not handle lost capture (`:200`). If capture is lost and the release lands outside the pad, the old press can remain recorded, blocking subsequent presses and leaving the readout in the mid-drag state.
