---
'@weasel-js/diagram-formats': patch
---

Reading DOT breaks a quoted label's line at a raw line break, as Graphviz does. Writing DOT writes a line break inside a line as `\n`.

<!-- entry: fix data -->
