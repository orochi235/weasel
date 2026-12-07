---
'@weasel-js/text': patch
---

`loadTextOutlines` waits for the face substituted for a missing family while it loads. The `textToPath` after it no longer fails with `'outlines-loading'`.

<!-- entry: fix -->
