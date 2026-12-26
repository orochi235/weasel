---
'@weasel-js/replay': major
---

A replay with `mode: 'flush'` keeps the recorded time between events, so separate clicks stay separate and a touch hold still long-presses

Each event's `timeStamp` carries its recorded spacing, ending as the replay starts, and a held touch or pen press waits out its recorded gaps.

<!-- entry: fix -->
