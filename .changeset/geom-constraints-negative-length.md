---
'@weasel-js/geom': patch
---

A `length` constraint with a negative length no longer applies: the solve reports it unsatisfied, as it does a non-finite one, and it no longer excuses a segment's collapse.

<!-- entry: fix -->
