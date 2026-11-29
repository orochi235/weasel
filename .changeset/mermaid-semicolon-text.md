---
"@weasel-js/diagram-formats": patch
---

A Mermaid gantt or timeline spells a `;` in a title, a section, a task, a period, or an event as `#59;`, so Mermaid reads the whole text instead of stopping at it.

<!-- entry: data fix -->
