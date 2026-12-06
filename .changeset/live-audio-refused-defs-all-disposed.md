---
"@weasel-js/diagram": patch
---

A live audio edit the graph refuses releases every node it built for that edit, even past one whose dispose hook throws, and still applies the rest of the edit.

<!-- entry: fix -->
