---
"@weasel-js/audio": patch
---

`AudioGraph.replace` on a playing graph starts the new source even when the old def's stop or dispose hook throws as it leaves at once.

<!-- entry: fix -->
