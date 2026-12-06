---
'@weasel-js/prefs': patch
---

`openPrefs`, `openPrefsSync`, and `usePrefsStore` refuse a schema with a key they cannot walk before opening storage or running migrations.

<!-- entry: fix -->
