---
'@weasel-js/labkit': patch
---

A tile's ref detaching after its id was already released no longer wakes every `useTileInScope` subscriber or runs a surface frame.

<!-- entry: fix -->
