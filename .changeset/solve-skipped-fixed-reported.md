---
'@weasel-js/geom': patch
---

`solveConstraints` reports a skipped `fixed` constraint as unsatisfied when the solve moves its anchor and no `reference` was given.

<!-- entry: fix -->
