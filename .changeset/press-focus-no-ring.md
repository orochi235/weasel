---
'@weasel-js/core': patch
---

A canvas focused by a press no longer matches `:focus-visible`

The canvas takes focus on a press as a pointer focus, so a keyboard focus ring styled on `:focus-visible` shows only when the keyboard reaches it.

<!-- entry: fix visual -->
