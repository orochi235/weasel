---
'@weasel-js/prefs': patch
'@weasel-js/ui': patch
---

A form with no `onReset` pins a leaf that starts pinned when it resets one that is auto, calling `onAutoChange(path, false)` before writing its default.

<!-- entry: fix -->
