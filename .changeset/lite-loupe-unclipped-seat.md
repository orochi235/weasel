---
'@weasel-js/labkit': patch
---

A lite loupe is never cut off by a clipping element around the themed one it renders into, inside a shadow root or out.

It now renders out of a themed element only when something clips it there, so one under a themed `overflow: hidden` wrapper stays in that wrapper and keeps all its styling.

<!-- entry: fix -->
