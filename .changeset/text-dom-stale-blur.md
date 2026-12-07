---
'@weasel-js/text-dom': patch
---

A blur from an edit that has already ended no longer closes the edit opened after it, as when the new edit's `onStart` moves focus.

<!-- entry: fix -->
