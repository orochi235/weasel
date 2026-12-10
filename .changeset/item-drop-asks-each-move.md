---
'@weasel-js/diagram': patch
---

`canDropItem` is asked again as a carried item moves within one shape or gap, so a host that refuses some points of a surface sees those points refused and no drop reported there.

<!-- entry: fix behavior -->
