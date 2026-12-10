# apps.site.demos.part5_3 single-pass review

Reviewed the nine files in the Skulkr area manifest at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Storage state, scene streaming, stroke controls, and export lifecycle | 1 |

## DEMO53-01 · P3 · PDF export link can show an earlier stroke configuration

The stroke trim lab updates the scene when its controls change at `apps/site/demos/StrokeTrimLabDemo.tsx:156`. Its SVG preview refreshes on the configuration change, but the PDF component retains the last object URL and labels it “Open the PDF” at line 144. After writing a PDF and changing a trim control, that link still opens the earlier export with no indication of which settings it represents. A failed subsequent write also leaves the older link visible.

Static review only. Stopped after the requested single pass.
