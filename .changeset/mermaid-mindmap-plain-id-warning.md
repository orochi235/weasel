---
'@weasel-js/diagram-formats': patch
---

Mermaid mind map export warns when it drops the id of a node with no shape, which Mermaid gives no id, so the node reads back under a new one.

<!-- entry: fix data -->
