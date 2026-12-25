---
'@weasel-js/diagram-formats': patch
---

Mermaid mind map export writes a shaped node's numbered id where the reader would otherwise give it to another node, and no longer warns that such a plain node's id was dropped.

<!-- entry: fix data -->
