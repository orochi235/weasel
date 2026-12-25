---
'@weasel-js/menu': patch
---

A menu closes once when a write made in `beforeClose` leads the host to dismiss it again

While `beforeClose` runs, value rows still take writes, and keys, presses, hovers and `collapse` are ignored.

<!-- entry: fix -->
