---
'@weasel-js/geom': patch
---

`solveLeastSquares` solves for the finite columns alone when it is given a non-finite one, rather than returning NaN for them.

<!-- entry: fix -->
