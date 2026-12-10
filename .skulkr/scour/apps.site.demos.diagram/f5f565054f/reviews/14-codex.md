# apps.site.demos.part1_2 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Verification: source inspection
- Scope: site demos from Clock through Diagram Live, including canvas, shader, debug snapshot, and graph examples.

## Findings

1. **A debug snapshot can mix overlay settings and frame data from different moments.** The snapshot handler closes over the overlay flags from the button press, awaits renderer warmup, and then reads the current view, size, and debug records while still passing the old flags (`apps/site/demos/DebugOverlayDemo.tsx:66`, `:81`). If overlay toggles change during warmup, the downloaded image can combine the old configuration with newer frame data and differ from what the canvas shows.
