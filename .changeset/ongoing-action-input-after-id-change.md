---
'@weasel-js/routing': patch
---

`useOngoingAction` opens the new action for input sent in the same render that changed its id, and commits the old action's open edit instead of handing it the new params.

<!-- entry: fix -->
