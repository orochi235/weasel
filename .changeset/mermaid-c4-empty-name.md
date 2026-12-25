---
'@weasel-js/diagram-formats': patch
---

Reading a Mermaid C4 element or boundary named `""` keeps its name empty; only an omitted or bare blank name falls back to the alias.

<!-- entry: fix data -->
