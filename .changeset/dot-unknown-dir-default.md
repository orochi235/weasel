---
'@weasel-js/diagram-formats': patch
---

Reading DOT reads an edge `dir` Graphviz does not know, such as `Forward`, as the graph's default direction. It warns that it did.

<!-- entry: fix -->
