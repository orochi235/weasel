---
'@weasel-js/simulation': patch
---

A simulation on a clock runs at most 64 steps in one frame and forgives the rest, so a long seek or a stalled main thread no longer freezes the page.

<!-- entry: fix behavior perf -->
