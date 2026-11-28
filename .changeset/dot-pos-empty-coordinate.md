---
'@weasel-js/diagram-formats': patch
---

Reading DOT refuses a `pos` or `bb` with an empty coordinate, such as `pos="1,"`, and lays the page out, rather than reading the gap as 0.

<!-- entry: fix -->
