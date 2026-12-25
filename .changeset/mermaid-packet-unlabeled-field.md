---
'@weasel-js/diagram-formats': patch
---

A packet field with an empty label survives Mermaid export and import as a field, written `" "`, while `""` still reads as a gap.

<!-- entry: fix data -->
