---
'@weasel-js/diagram-formats': patch
---

Mermaid export keeps a quadrant axis that has only its high end, writing its low end as `" "`, which the reader takes as absent.

<!-- entry: fix data -->
