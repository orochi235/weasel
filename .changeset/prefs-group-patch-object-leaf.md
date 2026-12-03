---
'@weasel-js/prefs': patch
---

`usePrefGroup`'s setter merges a patch into an object leaf, so `set({ box: { w: 5 } })` keeps `box.h`, where it replaced the whole value with the partial.

<!-- entry: fix -->
