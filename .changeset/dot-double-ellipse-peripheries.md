---
'@weasel-js/diagram-formats': patch
---

Writing DOT keeps a double ellipse's own width and height in Graphviz, as `shape=ellipse, peripheries=2`. Reading DOT reads an ellipse with two or more rings as a double ellipse.

<!-- entry: fix data -->
