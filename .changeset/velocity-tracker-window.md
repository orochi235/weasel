---
'@weasel-js/core': patch
---

A fling's speed is what the pointer moved in the last 100ms, so a pointer held still before release no longer starts a coast

`createVelocityTracker` and `useVelocityTracker` count a move that began before the window by the share of it made inside.

<!-- entry: fix -->
