---
'@weasel-js/path-tools': patch
---

A Shape Builder plan's `commit` leaves a fractional face index out of the pick, as it does one out of range, rather than throwing in `'merge'` mode.

<!-- entry: fix -->
