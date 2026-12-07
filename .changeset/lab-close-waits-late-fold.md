---
'@weasel-js/labkit': patch
---

Closing a lab while it is still moving storage from an older labkit read late now waits for that move to finish, so nothing writes to storage after close resolves.

<!-- entry: fix -->
