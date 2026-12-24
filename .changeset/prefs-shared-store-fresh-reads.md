---
'@weasel-js/prefs': patch
---

Stores `usePrefsStore` opens on one prefix read each other's writes at once, even from inside a subscriber.

<!-- entry: fix -->
