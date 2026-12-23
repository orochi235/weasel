---
'@weasel-js/forge': patch
---

Forge reads which watcher a dev server really uses, `CHOKIDAR_USEPOLLING` included, so a polling server gets no silent-watch warning.

A mac without `fsevents`, where chokidar polls, also has its writes wait to settle.

<!-- entry: fix -->
