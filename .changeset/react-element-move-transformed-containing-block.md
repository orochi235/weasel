---
'@weasel-js/react': patch
---

`watchElementMove` reports moves of a fixed or absolute element clipped by a transformed ancestor, which is its containing block, instead of missing a move that ancestor's clip hides.

<!-- entry: fix -->
