---
'@weasel-js/diagram-formats': patch
---

Exporting a sequence to Mermaid warns of an open-headed message not marked asynchronous, since Mermaid reads every open-headed message back as asynchronous.

<!-- entry: fix -->
