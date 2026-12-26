---
"@weasel-js/menu": patch
---

A captured value row whose replacement a later redraw removed writes through its own setter again

The same holds once the original entry is shown again: it reads and writes as itself, with its own value, bounds and `set`.

<!-- entry: fix -->
