---
'@weasel-js/react': patch
---

`useElapsed` and `useElapsedRaf` keep counting frame intervals when their `requestFrame` clock is replaced while running, rather than jumping by the gap between the two clocks' origins.

<!-- entry: fix -->
