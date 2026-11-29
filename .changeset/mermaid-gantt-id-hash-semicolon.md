---
"@weasel-js/diagram-formats": patch
---

A Mermaid gantt task id holding a `#` or a `;` is renamed when written, with a warning, as one holding a space or a comma already was, and the tasks starting after it name it by its new id.

<!-- entry: data fix -->
