---
'@weasel-js/routing': minor
---

`useGestureDispatcher` takes `presses: 'resolved'`, which leaves a primary press no binding would run to the element it landed on, uncaptured, so its click still reaches it.

<!-- entry: api -->
