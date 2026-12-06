---
'@weasel-js/ui': patch
---

An `InlineRange` drag carries on when its parent rerenders it with a new callback `ref`, rather than ending in `onValueCancel`.

<!-- entry: fix -->
