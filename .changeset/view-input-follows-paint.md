---
'@weasel-js/core': patch
---

Input over a canvas's views, and `viewAt`, follow its `layerVisibility` and `layerOrder`: the top painted view answers.

`createViewResolver` hands `occluded` the view that would win as a third argument.

<!-- entry: fix -->
