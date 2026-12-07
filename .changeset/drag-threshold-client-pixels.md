---
'@weasel-js/routing': patch
---

An action's `dragThresholdPx` is measured in client pixels on a surface whose `clientToLocal` scales, so a canvas inside a CSS scale starts the drag after the distance it names.

<!-- entry: fix -->
