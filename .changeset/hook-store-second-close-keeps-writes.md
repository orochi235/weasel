---
'@weasel-js/prefs': patch
---

A `usePrefsStore` store closed by its component and then unmounted keeps reading the writes made through it after the close.

<!-- entry: fix -->
