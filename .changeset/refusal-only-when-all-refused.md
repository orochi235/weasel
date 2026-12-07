---
'@weasel-js/routing': patch
---

The dispatcher's `refused` callback no longer reports a refusal for a key that another action took past its `enabled` gate and then passed on.

<!-- entry: fix -->
