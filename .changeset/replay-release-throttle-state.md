---
'@weasel-js/replay': patch
---

An input recorder lets go of a pointer's move throttle when the pointer lifts or cancels, and of every pointer when it stops, so a long recording on a touch device no longer grows with each contact.

<!-- entry: fix perf -->
