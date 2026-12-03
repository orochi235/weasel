---
'@weasel-js/audio': patch
---

When the tick timer's worker fails, its pending timers now fire when their delay runs out, rather than waiting their whole delay again.

<!-- entry: fix -->
