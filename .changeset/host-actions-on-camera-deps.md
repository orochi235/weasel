---
'@weasel-js/labkit': patch
---

`<HostActions>` on a camera's own element leaves the camera's `keymaps` and `dispatchTrace` deps to its live dispatcher, and calls `onRegistry` once its actions are registered.

<!-- entry: fix -->
