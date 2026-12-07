---
'@weasel-js/routing': patch
---

A drag whose passing handle calls `cancelAll` from its `onEnd` is torn down, and no longer handed on to the next drag action.

<!-- entry: fix -->
