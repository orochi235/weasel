---
'@weasel-js/clock': patch
---

A run that ended and is reopened, or held with `holdPosition`, under more passes stands at the end of the pass it ended in, as `declare` and a `loop` write already left it, rather than at the start of the next.

<!-- entry: fix -->
