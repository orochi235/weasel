---
'@weasel-js/core': patch
---

A presentation steps on from the page it last fitted, so Next passes a small page set between larger ones instead of returning to it.

`pageShown` takes the presentation's fit options as an optional third argument, and reads the page whose fit is the view already before falling back to the page most in view.

<!-- entry: fix -->
