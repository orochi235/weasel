---
'@weasel-js/geom': patch
---

`constrainPathsEdit` reports `converged: false` when a list it `replaces` names an anchor the path lacks, or loses a constraint to the edit

Every constraint of a replaced list has to hold after the edit; one left out of the solve does not.

<!-- entry: fix -->
