---
'@weasel-js/core': patch
---

Removing a path effect leaves its hidden source group in place when a member of that group is named in `keep`, rather than taking the member with it.

<!-- entry: fix -->
