---
'@weasel-js/labkit': patch
---

A presentation `seed` giving `state` or `view` as `undefined` counts as a changed seed against one that leaves it out, so reopening replaces the stored trial as a cold open would.

<!-- entry: fix -->
