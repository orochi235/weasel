---
"@weasel-js/routing": patch
---

A dispatcher with `yieldKeys` leaves a key only to a canvas in the window it was pressed in, so an app shortcut still runs while a canvas in an iframe or a popout holds the keys.

<!-- entry: fix -->
