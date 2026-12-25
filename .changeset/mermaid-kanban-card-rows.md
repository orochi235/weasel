---
'@weasel-js/diagram-formats': patch
---

Mermaid kanban cards keep their text rows, blank rows included, through export and import: rows the wrap would not make are written as lines joined by `<br>`, which reading splits on before wrapping each line.

<!-- entry: fix data -->
