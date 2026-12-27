---
"@weasel-js/renderer": patch
---

A registered image reloaded from the same URL shows its new pixels even when a draw runs before the renderer hears of the load.

`subscribeImageReady` also fires when a registered image element that has been drawn loads again.

<!-- entry: fix -->
