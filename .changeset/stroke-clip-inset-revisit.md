---
'@weasel-js/stroke': patch
---

A clip ribbon with a start inset measures its run from where the inset cut, so a trim on a path that later crosses back through that point no longer clips away the visible line.

<!-- entry: fix visual -->
