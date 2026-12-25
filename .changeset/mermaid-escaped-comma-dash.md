---
'@weasel-js/diagram-formats': patch
---

Reading Mermaid keeps a dash written with an escaped comma, `stroke-dasharray:5\,3`, as two lengths, and the style property after it.

<!-- entry: fix -->
