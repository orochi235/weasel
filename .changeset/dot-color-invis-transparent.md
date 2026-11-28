---
'@weasel-js/diagram-formats': patch
---

DOT reading treats the color `invis` as transparent, as Graphviz does, instead of dropping it with a warning.

<!-- entry: fix data -->
