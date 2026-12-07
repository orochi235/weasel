---
'@weasel-js/text': patch
---

`textToPath` throws from the first call for a character drawn by a fallback face with no outlines, rather than leaving it out until it bakes.

<!-- entry: fix -->
