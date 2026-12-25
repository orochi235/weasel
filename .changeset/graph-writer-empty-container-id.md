---
'@weasel-js/diagram-formats': patch
---

Writing DOT or Mermaid keeps a container whose id is the empty string, and leaves the shapes outside it at the top level.

<!-- entry: fix -->
