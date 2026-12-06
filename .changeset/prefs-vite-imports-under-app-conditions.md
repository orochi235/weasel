---
'@weasel-js/prefs': patch
---

`weaselPrefsCss` imports the schemas under the resolve conditions the Vite project adds, so their defaults come from the same package exports the app's do.

<!-- entry: fix -->
