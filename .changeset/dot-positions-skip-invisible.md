---
'@weasel-js/diagram-formats': patch
---

Reading DOT with `pos` places the page around the visible nodes only, and an invisible node with no `pos` no longer discards the others' positions.

<!-- entry: fix -->
