---
'@weasel-js/animator': patch
---

A nested timeline track object listed twice in one `tracks` array holds its targets once for each listing, as two track objects sharing a timeline do.

<!-- entry: fix -->
