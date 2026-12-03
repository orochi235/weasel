---
'@weasel-js/storage': patch
---

A record cache opening over the memory adapter no longer misses a peer's write that lands while it reads.

The adapter delivers each change to whoever is listening when it arrives.

<!-- entry: fix -->
