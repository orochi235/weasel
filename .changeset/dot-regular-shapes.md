---
'@weasel-js/diagram-formats': patch
---

Reading DOT gives a `circle`, `doublecircle`, `square`, or `regular=true` node equal width and height, as Graphviz does. The size is the larger of those set, or 0.5in when neither is.

<!-- entry: fix data -->
