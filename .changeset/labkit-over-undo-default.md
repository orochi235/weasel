---
'@weasel-js/labkit': patch
---

Undoing the first edit of a setting the lab shares, where it held no value, writes the setting's default back to `over`, not `undefined`.

<!-- entry: fix -->
