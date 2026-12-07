---
'@weasel-js/text': patch
---

`loadTextOutlines` waits for the outlines of the face substituted for a missing family while they load, so the `textToPath` after it no longer fails with `'outlines-loading'`.

<!-- entry: fix -->
