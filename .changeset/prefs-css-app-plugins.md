---
'@weasel-js/prefs': patch
---

`weaselPrefsCss` loads schemas through the app's own Vite plugins, so one may import a virtual module or a file only a plugin can load.

<!-- entry: fix -->
