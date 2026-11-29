---
'@weasel-js/text-dom': patch
---

Deleting the LF of a CRLF line ending in the text editor leaves the line broken at the CR, as the canvas breaks it.

<!-- entry: fix visual -->
