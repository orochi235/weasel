---
'@weasel-js/react': patch
---

A `useVisibleRaf` loop whose target sits in a popout window follows that window's visibility and, with no clock of its own, runs on that window's animation frames, rather than the opener's.

<!-- entry: fix -->
