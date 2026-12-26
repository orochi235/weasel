---
'@weasel-js/prefs': patch
---

Setting one option of a scoped pref while storage is still unread keeps the other options storage held once the read lands.

<!-- entry: fix -->
