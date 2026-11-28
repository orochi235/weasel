---
'@weasel-js/diagram-formats': patch
---

Reading DOT with `pos` places the page around its visible nodes only. An invisible node with no `pos` no longer discards the others' positions.

<!-- entry: fix -->
