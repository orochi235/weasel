---
'@weasel-js/core': patch
---

Disposing an earlier `registerProbe` of a getter leaves a later registration of the same getter answering.

<!-- entry: fix -->
