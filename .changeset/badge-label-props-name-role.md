---
'@weasel-js/ui': patch
---

A badge's focusable element keeps the role, `aria-label`, `aria-labelledby` and style given through `labelProps`, with or without `onRemove`

A tooltip badge's `img` role is only a default now, and its label text names it only when no `aria-label` is given. On a removable badge, `aria-labelledby` moves to the label that takes focus, as `aria-label` does.

<!-- entry: fix -->
