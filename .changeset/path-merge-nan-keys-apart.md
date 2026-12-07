---
'@weasel-js/geom': patch
---

`pathMerge` keeps inputs whose keys are `NaN` apart, as its documented `===` comparison says, rather than uniting them.

<!-- entry: fix -->
