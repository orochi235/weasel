---
'@weasel-js/animator': patch
---

A `seek` from a sampled track's `onTick` leaves every track showing the time it sought to; the tracks after the seeking one are no longer sampled again at the old time.

<!-- entry: fix -->
