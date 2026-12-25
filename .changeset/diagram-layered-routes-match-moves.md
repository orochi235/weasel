---
'@weasel-js/diagram': patch
---

`layeredPlan` builds its routes, label points and ports with every node where its `moves` leave it, a node that settles back within `tolerance` of where it started included.

<!-- entry: fix -->
