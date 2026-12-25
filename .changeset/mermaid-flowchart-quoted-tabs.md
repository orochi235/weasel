---
'@weasel-js/diagram-formats': patch
---

A Mermaid flowchart reads a tab beside a quoted shape text or pipe label as it reads a space, so `A["Ready"	]` imports and the quotes stay out of the label.

<!-- entry: fix -->
