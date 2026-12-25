---
'@weasel-js/text': patch
---

`caretIndexAt` answers 0 for a point above the text, even while its leading run waits for its font

<!-- entry: fix -->
