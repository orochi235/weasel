# apps.site.demos.part3_1 single-pass review

Reviewed the 23 files in the Skulkr area manifest at Weasel main commit `4be5d81b83a65064c415547a4b0bf3416d9990a8`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo tool wiring, curve and layout controls, WebGL lifetime, and loupe interaction | 1 |

## DEMO31-01 · P3 · The 3D line demo silently shows an empty canvas when its WebGL context is unavailable

`apps/site/demos/Lines3dDemo.tsx:75` exits the setup effect if the overlay cannot obtain a WebGL2 context. The base scene deliberately supplies an empty draw function at line 103, so without the overlay the reader gets a blank scene. No state or UI distinguishes that setup failure from a successful render. The demo should indicate that the line renderer is unavailable when context creation fails.

Evidence is from the initialization, draw loop, and rendered markup. No browser tests ran. Stopped after the requested single pass.
