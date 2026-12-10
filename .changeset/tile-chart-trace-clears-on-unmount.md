---
'@weasel-js/ui': patch
---

A tile chart clears its trace when the hovered or focused tile is removed, rather than keeping that key traced, and `onTrace` hears `null`.

<!-- entry: fix -->
