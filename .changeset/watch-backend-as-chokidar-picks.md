---
'@weasel-js/forge': patch
---

Forge reads which file watcher a dev server really uses, `CHOKIDAR_USEPOLLING` and a mac without `fsevents` included, so a polling server is not warned about silent file events and its writes still wait to settle.

<!-- entry: fix -->
