---
'@weasel-js/menu': minor
'@weasel-js/ui': patch
---

Moving the pointer diagonally to a menu color row's picker no longer closes it on the rows it crosses, as a submenu is held open.

`MenuController.setRowChild(level, rect | null)` tells the controller where a child a row hangs is that is no level of the menu.

<!-- entry: fix api -->
