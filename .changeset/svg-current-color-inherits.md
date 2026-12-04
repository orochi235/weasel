---
'@weasel-js/svg': patch
---

A child that sets its own `color` under a group's `fill="currentColor"` or `stroke="currentColor"` now imports with that paint resolved against its own color, rather than inheriting the group's.

<!-- entry: fix -->
