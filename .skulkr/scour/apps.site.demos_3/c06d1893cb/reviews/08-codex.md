# apps.site.demos.part2_1 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: site demos from Diagram Nodes through Force Graph, including export, path labs, and editing examples.

## Findings

1. **A selection export can crop the current drawing to an older selection box.** The demo computes the selection bounds before export and passes them as a fixed region (`apps/site/demos/ExportDemo.tsx:43`, `:54`). Export capture retries if document content changes during warmup, but only recomputes bounds for callable region sources (`packages/export/src/captureExport.ts:38`). If a selected shape moves during warmup, the retry can draw the new geometry into the old crop and omit part or all of the shape.
