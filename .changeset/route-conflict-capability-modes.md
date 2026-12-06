---
'@weasel-js/routing': patch
---

The route-conflict check, given `modes`, reports two tools with `capabilities` only when some mode allows both, since routing drops a tool whose capabilities the active mode does not allow.

<!-- entry: fix -->
