---
"@weasel-js/ui": patch
---

A `Bar` with `fit` and `overflow="menu"` shortens its labels before it folds any cell into More, and as room returns unfolds cells before it lengthens the labels again; it keeps asking for its length at the full forms. Before, cells folded while their labels stayed long.

<!-- entry: fix -->
