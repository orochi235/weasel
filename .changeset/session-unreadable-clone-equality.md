---
'@weasel-js/editor': patch
---

An unreadable session entry kept in IndexedDB is no longer taken as already kept aside when its copy holds a different `Map` or `Set`, so it is never saved over before its own copy lands.

<!-- entry: fix -->
