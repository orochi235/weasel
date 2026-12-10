# apps.site.demos.part5_4 single-pass review

Reviewed the nine files in the Skulkr area manifest at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | SVG round trip, canvas and editor wiring, font loading, and symmetry controls | 1 |

## DEMO54-01 · P3 · Editing a symmetry setting can move the group's center

The symmetry lab rounds canvas edits to center coordinates and the angle before displaying them in the panel at `apps/site/demos/SymmetryLabDemo.tsx:167`. When a user changes another setting such as Count, the panel writes all of its displayed values back at line 153. A fractional center or angle from the canvas is then replaced with the rounded display value, shifting or rotating the pattern even though the user only edited Count.

Static review only. Stopped after the requested single pass.
