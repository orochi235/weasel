---
'@weasel-js/routing': patch
---

Dispatchers of views closed under a `views.targets` with no `subscribe` are released once their gestures end, rather than held until the surface unmounts.

<!-- entry: fix perf -->
