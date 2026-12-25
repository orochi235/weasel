---
'@weasel-js/renderer': patch
---

Text filled with a registered paint no longer keeps a scratch buffer as wide as its widest run and as tall as its tallest block

The buffer grows on one side only while it stays near the size of the region asked for; otherwise it is reallocated at that region's size.

<!-- entry: fix perf -->
