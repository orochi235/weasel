---
'@weasel-js/editing': patch
---

A polygon or star drawn or placed with a `minSize` is no smaller than it on either axis, measured on the shape itself.

The radius grows until the shape's own extent reaches the minimum, and its box grows with it. A placed one can come out larger than its `size`.

<!-- entry: fix visual -->
