---
'@weasel-js/prefs': patch
'@weasel-js/storage': patch
---

`usePrefsStore` saves edits again on a remount after a newer version stopped a store that had closed with a write still queued.

<!-- entry: fix -->
