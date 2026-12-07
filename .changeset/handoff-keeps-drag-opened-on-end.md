---
'@weasel-js/routing': patch
---

A drag handle that passes the drag on and opens a new drag for the same pointer from its `onEnd` keeps that new drag; it is no longer replaced or fed the passed move.

<!-- entry: fix -->
