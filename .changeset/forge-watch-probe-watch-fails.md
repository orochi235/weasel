---
'@weasel-js/forge': patch
---

A dev server's check for missing file events ends as soon as the OS file watch it uses fails, rather than at its deadline.

<!-- entry: fix -->
