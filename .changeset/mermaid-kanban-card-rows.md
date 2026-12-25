---
'@weasel-js/diagram-formats': patch
---

Mermaid kanban cards keep their text rows, blank ones included, through export and import. Rows the wrap would not make are written as lines joined by `<br>`, which reading splits on before wrapping each line, so a literal `<br>` in card text now starts a new row.

<!-- entry: fix data -->
