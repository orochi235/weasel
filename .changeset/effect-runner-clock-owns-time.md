---
'@weasel-js/diagram': patch
---

`useEffectRunner` with a clock seeks at the time the clock accepts, and its reset leaves the runner paused at the clock's start with no run.

<!-- entry: fix -->
