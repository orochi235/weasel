---
'@weasel-js/cursor': patch
---

A cursor fallback ending inside an unclosed CSS comment is read as CSS reads it, and baked with the comment closed.

<!-- entry: fix -->
