---
'@weasel-js/core': patch
---

A page too small on screen for `collapseBelowPx` draws what is on it, each group at its own rung, instead of a gray box

`collapseBelowPx` no longer applies to a page or the page run: they are structure, so the walk and the visibility index always visit their children. A page's own `lod`, or a ladder its painter declares, still applies.

<!-- entry: fix visual -->
