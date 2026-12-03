---
'@weasel-js/core': patch
---

A worker canvas's animator calls made while the canvas is hidden fold together: a run cancelled before it was sent never starts, and only the last pause, resume, or time scale of each kind is sent.

<!-- entry: fix perf -->
