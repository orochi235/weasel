---
'@weasel-js/menu': minor
'@weasel-js/ui': patch
'@weasel-js/hud': patch
---

Holding Enter to open a menu no longer runs its first item: a menu ignores the auto-repeat of Enter and Space, in the DOM menu and the HUD.

`MenuController.key` takes an optional third argument, `repeat`, for a host to pass its key event's auto-repeat flag.

<!-- entry: fix api -->
