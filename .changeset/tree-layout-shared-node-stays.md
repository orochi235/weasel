---
"@weasel-js/diagram": patch
---

The tree layout keeps a node with two parents under the same one wherever the nodes sit, so a second run moves nothing.

The parent is the one a depth-first walk in graph order reaches first. Where nodes sit still orders siblings and roots.
This holds for `radial` and `forestOf` too.

<!-- entry: fix -->
