---
'@weasel-js/text': patch
---

`loadTextOutlines` waits for the font of a run holding only spaces, tabs or line breaks, so the call after it no longer throws `outlines-loading`

<!-- entry: fix -->
