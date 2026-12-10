# apps.site.demos.part5_3 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: storage, scene streaming, stroke and fill, stroke markers, stroke trim, and stroke width.

## Findings

1. **A failed PDF export leaves the previous PDF available under the same link.** The Stroke Trim lab clears the error when a new request starts, but retains the previous URL until a new export succeeds (`apps/site/demos/StrokeTrimLabDemo.tsx:123`). After a failed export, the error and the unchanged “Open the PDF” link render together. If the user edited the strokes since the last successful export, that link still opens the older drawing with no indication of which export produced it.
