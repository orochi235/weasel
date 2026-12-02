---
'@weasel-js/core': patch
---

A render worker that answers a frame late, after it timed out, no longer makes the page resend the whole scene a second time.

<!-- entry: fix perf -->
