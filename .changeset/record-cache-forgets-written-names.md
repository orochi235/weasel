---
'@weasel-js/storage': patch
---

A long-running record cache no longer keeps the name of every record it has ever written: it forgets one `retryMaxMs` (30 seconds by default) after its last write to it lands, and takes another writer's change to it as heard from then on.

<!-- entry: fix perf -->
