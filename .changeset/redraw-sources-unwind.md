---
'@weasel-js/core': patch
---

`subscribeToSources` cleans up every source when one throws. A throw on subscribe undoes the sources subscribed before it, and a throw on unsubscribe still lets the rest unsubscribe.

<!-- entry: fix -->
