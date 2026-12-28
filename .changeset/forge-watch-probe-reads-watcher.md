---
'@weasel-js/forge': patch
---

The check for missing file events is skipped on every dev server whose file watcher polls, including one that fell back to polling.

<!-- entry: fix -->
