---
'@weasel-js/labkit': patch
---

`useClockFrame` inside a `<HeldClock>` hears the held moment once, whenever it mounts, and none of the frames run to reach it.

<!-- entry: fix -->
