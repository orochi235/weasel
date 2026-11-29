---
'@weasel-js/labkit': patch
---

A `<HeldClock>` held at the time its clock opens, such as the first frame of `<ClockFrames>`, now calls `useClockFrame` inside it, so that frame is drawn.

<!-- entry: fix -->
