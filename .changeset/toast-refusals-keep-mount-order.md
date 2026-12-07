---
'@weasel-js/ui': patch
---

Handing an older `ToastRegion` a new `queue` no longer moves refused-command toasts to it: the region mounted last keeps telling them.

<!-- entry: fix -->
