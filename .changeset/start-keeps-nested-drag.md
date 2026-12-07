---
'@weasel-js/routing': patch
---

An ongoing action whose `start` dispatches a drag on its own pointer keeps that drag in flight, and the handle `start` then returns is canceled at once rather than replacing it.

<!-- entry: fix -->
