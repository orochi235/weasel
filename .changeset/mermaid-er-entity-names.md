---
'@weasel-js/diagram-formats': patch
---

Mermaid ER diagrams read quoted entity names (`"Order Item"`) and names in any script, and write every id so it reads back as itself, quoting it where it must.

The writer spells an id bare where Mermaid reads it bare and quoted otherwise, carrying a quoted entity's colors by a `classDef` and `:::`, since Mermaid's `style` takes no quoted name. Only an id no quote can hold (one with a `"`, `%`, backslash, or line break) is still written cleaned, now with a warning.

<!-- entry: fix data -->
