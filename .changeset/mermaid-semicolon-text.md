---
"@weasel-js/diagram-formats": patch
---

A Mermaid gantt or timeline writes a `;` in its text as `#59;`, so Mermaid reads the whole text instead of stopping at it.

<!-- entry: data fix -->
