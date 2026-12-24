---
'@weasel-js/labkit': patch
---

Closing a lab or unmounting a `<Persistence>` while storage cannot be read frees it at once, though another still holds the key

<!-- entry: fix -->
