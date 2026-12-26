---
'@weasel-js/renderer': patch
---

`createUploadTracker` keeps an upload written over before any draw at the stride its own layout gave it, even when a later draw's indices are unknown

<!-- entry: fix -->
