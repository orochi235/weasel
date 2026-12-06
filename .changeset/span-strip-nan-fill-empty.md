---
'@weasel-js/ui': patch
---

A `SpanStrip` span whose `fill` is NaN, such as a progress ratio of 0 / 0, draws empty rather than fully filled, and one whose `ms` is NaN takes no length.

<!-- entry: fix visual -->
