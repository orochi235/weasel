---
'@weasel-js/routing': patch
---

`captureGesture` captures a touch drag on a scrollable page instead of letting the browser scroll

While `drag` is among the kinds, a touch that starts on the target pans nothing until the capture settles and its
press is up.

<!-- entry: fix behavior -->
