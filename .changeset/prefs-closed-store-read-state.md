---
'@weasel-js/prefs': patch
---

A `PrefsStore` closed before storage was read says so: `read()` resolves false and `whenRead()` stays pending.

<!-- entry: fix -->
