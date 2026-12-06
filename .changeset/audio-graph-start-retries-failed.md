---
"@weasel-js/audio": patch
---

An audio graph's `start` while it plays starts again each source whose last start threw, rather than doing nothing; sources already running are left alone.

<!-- entry: fix -->
