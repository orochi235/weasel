---
'@weasel-js/routing': patch
---

`useOngoingAction` opens the new action for input sent in the render that changed its id. The old action's open edit is committed rather than handed the new params.

<!-- entry: fix -->
