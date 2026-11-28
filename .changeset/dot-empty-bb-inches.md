---
'@weasel-js/diagram-formats': patch
---

DOT reading treats an empty `bb` as no `bb`: node `pos` reads in inches, not as points at 1/72 the size.

<!-- entry: fix data -->
