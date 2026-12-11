---
'@weasel-js/p-touch': patch
---

`writeLbx` reports a group composite, such as `destination-out`, drawn over native objects before it in `skipped`: the file cannot composite onto them, so the export does not erase or blend with them.

<!-- entry: fix -->
