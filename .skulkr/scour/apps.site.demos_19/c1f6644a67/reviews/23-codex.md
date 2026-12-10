# apps.site.demos.part6_3 single-pass review

Reviewed the 18 files in the Skulkr area manifest at Weasel main commit `7a506a38d803c1f841e27c8fd0d0091303d27246`, using committed source.

| Pass | Focus | New findings | Cumulative |
| --- | --- | ---: | ---: |
| 1 | Graph pose lifecycle, path lab actions, solver readouts, resize geometry, score rendering, and glyph order | 1 | 1 |

## DEMO63-01 · P3 · The resize preview disappears when a handle crosses the opposite edge

`apps/site/demos/rotatedResize/panels.tsx:62` passes the live pose's signed width straight to an SVG rectangle. `apps/site/demos/rotatedResize/math.ts:103` and the pose descriptor preserve signed extents when the drag crosses an edge. From the default green rectangle, drag its bottom-right handle about 147 pixels left and 85 up, along the rectangle's local horizontal axis. Its width goes from 160 to about −10. SVG rejects a negative rectangle width, so the dashed ghost that is supposed to show the proposed pose disappears while the gesture is still active. The preview should continue showing the extent of the crossed rectangle, or the demo should keep the proposed extent within the supported range.

Evidence is from the pointer-to-pose-to-SVG source path and a read-only arithmetic check. No browser run or tests.

Stopped after the requested single pass.
