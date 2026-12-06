---
'@weasel-js/react': patch
---

A `useVisibleRaf` frame outstanding when its `requestFrame` clock is replaced moves to the new clock instead of waiting on the old one.

<!-- entry: fix -->
