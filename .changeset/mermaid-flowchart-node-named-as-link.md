---
'@weasel-js/diagram-formats': patch
---

Reading a Mermaid flowchart keeps a node whose id is also a link's, such as `e1` in `A e1@--> B` and `e1 --> C`.

<!-- entry: fix data -->
