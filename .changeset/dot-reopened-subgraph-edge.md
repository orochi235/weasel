---
'@weasel-js/diagram-formats': patch
---

Reading DOT, an edge to a named subgraph opened more than once joins every node from each of its openings, as Graphviz draws it.

<!-- entry: fix -->
