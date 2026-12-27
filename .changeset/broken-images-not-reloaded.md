---
'@weasel-js/renderer': patch
---

A scene drawing more than 256 images that fail to load asks for each once, rather than reloading them at every frame.

<!-- entry: fix -->
