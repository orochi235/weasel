---
'@weasel-js/diagram-formats': patch
---

Mermaid mind map export keeps every shape its root reaches when connectors make a loop, dropping only the connector that closes it.

<!-- entry: fix data -->
