---
"@weasel-js/audio": patch
---

Queued node voices allocate their gain and panner when the scheduler dispatches them.

<!-- entry: fix perf -->
