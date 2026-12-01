---
'@weasel-js/routing': patch
---

`captureGesture` and `captureKey` record a chord by the key it is matched on: Option+E on a Mac records Alt+E rather than `Dead`, and Ctrl+я on a Russian layout records Ctrl+Z, which still matches after switching to a Latin layout.

<!-- entry: rank=0 fix -->
