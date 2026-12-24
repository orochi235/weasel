---
'@weasel-js/svg': patch
---

A shape in a nested `<svg>` keeps its own copy of a group's gradient whose percentages are of the nested viewport, instead of taking the group's.

<!-- entry: fix visual -->
