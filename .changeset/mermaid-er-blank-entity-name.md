---
'@weasel-js/diagram-formats': patch
---

A Mermaid ER entity with an empty quoted alias (`A[""]`) reads with a blank name, so an entity exported with a blank name keeps it rather than taking its id.

<!-- entry: fix data -->
