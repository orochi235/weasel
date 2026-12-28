---
"@weasel-js/ui": patch
---

The More menu of a `Bar` with `fit` and `overflow="menu"` stays open as the bar grows, and closes only once every cell fits.

Trying longer labels used to put every cell back on the line for a moment, which shut the menu, and opening it could set the bar trying them. The labels now lengthen once the menu is closed.

<!-- entry: fix -->
