---
'@weasel-js/text': patch
---

`caretIndexAt` spans the whole of what one source character drew, such as an uppercased `ß`, when tracking pulls its glyphs back to the left

<!-- entry: fix -->
