---
'@weasel-js/routing': patch
---

Replacing the `views` given to `useGestureDispatcher` redraws for the new views' dispatchers right away, rather than only after the new views next report a change.

<!-- entry: fix -->
