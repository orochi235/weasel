---
'@weasel-js/gestures': patch
---

`parseRoute` refuses a key route that `routeToSpec` would, such as `keyDown(z?shift) +shift` or an unknown optional modifier, so `describeRoute` and the devtools route strip never present it as a working shortcut.

<!-- entry: fix -->
