---
'@weasel-js/history': patch
---

`onSkip` from a best-effort restore is no longer called again when a failed undo, redo or goto puts its step back, so each restored op is reported once per step that reaches it.

<!-- entry: fix -->
