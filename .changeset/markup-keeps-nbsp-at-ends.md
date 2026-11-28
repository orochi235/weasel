---
'@weasel-js/diagram-formats': patch
---

Reading a DOT HTML label or Mermaid text keeps a `&nbsp;` (Mermaid's `#nbsp;`) at either end of a line.

<!-- entry: fix -->
