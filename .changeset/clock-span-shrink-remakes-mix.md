---
'@weasel-js/clock': patch
---

A clock with a mix stays inside its run when a new duration, loop, declaration or override ends the run before the earliest time its history keeps.

The mix is made again there, as `reset` does, so what was cued on it since it opened is gone; `ClockHandle.mix` is the new one.

<!-- entry: fix behavior -->
