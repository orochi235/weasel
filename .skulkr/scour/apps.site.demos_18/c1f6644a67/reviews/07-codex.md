# apps.site.demos.part6_2 single-pass review

Reviewed the fifteen files in the Skulkr area manifest at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Viewport and animation behavior, curve controls, and demo drawing and export helpers | 1 |

## DEMO62-01 · P3 · A flick can land outside the resized stage

The flick demo clamps the landing target to the stage size when the coast ends at `apps/site/demos/animation/FlickSnapPanel.tsx:106`. If the stage shrinks during the spring that follows, the resize callback at line 145 only updates the stored dimensions. The spring keeps its earlier target and commits the landing without checking the new bounds. A block heading toward a rightmost or bottommost grid cell can finish partly or wholly outside the visible stage.

Static review only. Stopped after the requested single pass.
