---
'@weasel-js/ui': patch
---

Two presses far apart on one page tab no longer count as a double press: they must land within the `gestures.doubleClickPx` kit setting, as the kit's other double clicks do.

<!-- entry: fix -->
