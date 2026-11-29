---
'@weasel-js/text-dom': patch
---

The text editor keeps a line break the browser leaves inside a non-newline line break, such as U+2028, so the caret stays where it was.

<!-- entry: fix -->
