---
"@weasel-js/audio": patch
---

A zero-fade `AudioGraph.replace` starts the new source even when the old def's stop or dispose throws.

It closes every edge into a dropped port, and `remove` closes every edge past one whose cleanup throws.

<!-- entry: fix -->
