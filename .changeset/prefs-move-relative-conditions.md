---
'@weasel-js/prefs': patch
---

Moving several settings together in the schema editor keeps a moved setting's item- or group-relative condition on the moved setting it read, even when that one was renumbered where it landed.

<!-- entry: fix -->
