---
"@weasel-js/diagram-formats": patch
---

A Mermaid gantt whose title or section name is empty or only spaces is written without that `title` or `section` line, which Mermaid cannot read; an unnamed section's tasks join the section before it, with a warning.

<!-- entry: data fix -->
