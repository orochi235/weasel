---
"@weasel-js/audio": patch
---

Scheduled callbacks that keep booking more work inside the lookahead no longer hold the main thread.

What they book fires on a pass in a new task.

<!-- entry: fix -->
