---
'@weasel-js/prefs': patch
'@weasel-js/ui': patch
---

A form with no `onReset` pins an auto leaf that starts pinned when it resets it, calling `onAutoChange(path, false)`.

<!-- entry: fix -->
