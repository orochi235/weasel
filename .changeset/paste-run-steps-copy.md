---
'@weasel-js/editing': patch
---

Pasting again places the copy as it was taken, one step on from the last paste that made something.

This holds for the in-memory Paste and for Cmd+V of a weasel copy. An in-memory paste with no point after one with a point lands one step on from that point; a drop from the OS clipboard leaves the run where it was.

<!-- entry: fix -->
