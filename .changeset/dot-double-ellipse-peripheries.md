---
'@weasel-js/diagram-formats': patch
---

Writing DOT gives a double ellipse `shape=ellipse, peripheries=2`, which Graphviz draws at the node's own width and height, and reading DOT reads an ellipse with two or more rings as a double ellipse.

<!-- entry: fix data -->
