---
'@weasel-js/diagram-formats': patch
---

Reading DOT gives a `circle`, `doublecircle`, `square`, or `regular=true` node equal width and height, as Graphviz draws it: the larger of the sizes set, or 0.5in when neither is.

<!-- entry: fix data -->
