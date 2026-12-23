---
'@weasel-js/core': patch
---

A new `geometry` given to `useAnimatedReflow` carries every axis of the next glide. Keep `geometry` one object between renders: a glide asked for under a new one starts over from the pose on screen.

<!-- entry: fix -->
