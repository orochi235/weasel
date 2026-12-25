---
'@weasel-js/diagram-formats': patch
---

Writing a Mermaid flowchart writes no link id that a node, a subgraph, or an earlier link already holds, since reading it back could not keep it.

<!-- entry: fix data -->
