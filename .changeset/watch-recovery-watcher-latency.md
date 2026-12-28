---
'@weasel-js/forge': patch
---

Watch recovery waits out `awaitWriteFinish`, `atomic`, and polling intervals, so a slow watcher's save is handled once.

<!-- entry: fix -->
