---
'@weasel-js/svg': major
---

A dropped SVG's encoding is taken from the first hint a decoder knows

`readFileText` gave up on a file's other encoding hints once one was unusable. A charset in the file's type that no
decoder knows now falls through to the byte-order mark and the XML declaration rather than to UTF-8, and a UTF-16
file with no byte-order mark is told by the zero byte beside its first `<`, where its declaration cannot be read. A
declaration naming UTF-16 in bytes readable as ASCII is ignored, since it is wrong about them.

<!-- entry: fix data -->
