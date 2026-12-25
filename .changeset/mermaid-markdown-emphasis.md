---
'@weasel-js/diagram-formats': patch
---

Reading a Mermaid markdown label keeps `**` and `__` inside code spans, inside words, and where they are not paired, and drops only the ones that mark bold text.

<!-- entry: fix -->
