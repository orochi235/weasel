---
'@weasel-js/ui': patch
---

`useScrollSpy` stops observing a section once it leaves the container, so a remounted section no longer stays held in memory.

<!-- entry: rank=-5 fix -->
