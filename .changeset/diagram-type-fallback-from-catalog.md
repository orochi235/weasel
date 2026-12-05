---
"@weasel-js/diagram": patch
---

The diagram type readers and writers given a `types` catalog with no `flowchart` fall back to the catalog's first type rather than the shipped flowchart, so a stencil group added to a scene with no type is kept.

<!-- entry: fix -->
