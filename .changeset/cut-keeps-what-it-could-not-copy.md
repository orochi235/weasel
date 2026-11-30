---
'@weasel-js/editing': patch
---

Cut leaves the selection in place when nothing could be copied, as on an adapter without `snapshotSelection`, rather than deleting it.

<!-- entry: fix -->
