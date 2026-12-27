---
'@weasel-js/forge': patch
---

A story re-exported from a helper module, or returned by a function, is refused when its `isolate` is not a string literal. Give the literal in the story, since the workshop reads it without running the file.

<!-- entry: fix -->
