---
'@weasel-js/diagram-formats': patch
---

Reading DOT decodes entities such as `&amp;` and `&#169;` in plain quoted labels, as Graphviz does. Writing DOT writes an `&` that would start one as `&amp;`.

<!-- entry: fix data -->
