---
'@weasel-js/menu': major
'@weasel-js/ui': major
'@weasel-js/hud': major
---

Holding Enter to open a menu no longer runs its first item: a menu ignores the auto-repeat of Enter and Space, in the DOM menu and the HUD.

`MenuController.key` takes an optional third argument, `repeat`, for a host to pass its key event's auto-repeat flag.

<!-- entry: fix api -->
