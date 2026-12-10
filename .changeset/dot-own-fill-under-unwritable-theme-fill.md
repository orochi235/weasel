---
'@weasel-js/diagram-formats': patch
---

Exporting DOT under a theme whose shape fill DOT cannot write, such as a CSS variable, keeps each shape's own fill, marking it `filled` so Graphviz draws it and it reads back.

<!-- entry: fix data -->
