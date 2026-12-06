---
'@weasel-js/routing': patch
---

The route-conflict check no longer reports two `claimed` contributions as competing unless they claim an affordance owner in common, since each takes only input that hit its own affordances.

<!-- entry: fix -->
