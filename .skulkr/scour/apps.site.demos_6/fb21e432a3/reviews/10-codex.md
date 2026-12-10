# apps.site.demos.part3_2 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: demos from Menu through Path Snap, including Mermaid diagrams, labels, paint, and path editing.

## Findings

1. **A Mermaid scene-conversion error can leave the previous diagram on screen without feedback.** The demo handles rejection from reading a Mermaid sample, but calls `documentSpecs` inside the fulfillment handler (`apps/site/demos/MermaidKindsDemo.tsx:27`). If converting a parsed document throws, the paired rejection handler cannot catch it. The old diagram stays visible under the newly selected kind, and the error escapes the demo's alert.
