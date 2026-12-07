---
'@weasel-js/routing': patch
---

A `keyboard: 'page'` dispatcher sharing an element with a `keyboard: 'first'` one hears a key the first declines only after the focused element's handlers, and not at all if one of them prevented it.

<!-- entry: fix -->
