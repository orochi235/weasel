---
'@weasel-js/geom': patch
---

A constraint with a `NaN` length or on an anchor at a non-finite coordinate is reported in `unsatisfied` and left out of the solve, and the other constraints still solve.

<!-- entry: fix -->
