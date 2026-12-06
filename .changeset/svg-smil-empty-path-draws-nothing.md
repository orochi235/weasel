---
'@weasel-js/svg': patch
---

An imported SMIL animation that sets a path's `d` to empty draws nothing there. A `d` with other commands than the first is stepped to rather than throwing.

<!-- entry: fix visual -->
