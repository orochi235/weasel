---
'@weasel-js/theme': patch
---

`applyTheme` with `weights` sets `color-scheme` from the value each axis weighs most, so native controls and scrollbars turn light partway through a dark-to-light transition rather than when the selection changes.

<!-- entry: fix visual -->
