---
'@weasel-js/prefs': patch
---

A `usePrefsStore` component remounted while its last close is still sending writes reads those writes, over an adapter whose writes land later.

<!-- entry: fix -->
