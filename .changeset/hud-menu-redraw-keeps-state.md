---
'@weasel-js/hud': minor
---

A HUD context menu keeps its highlight, open submenus and what is being typed when the open menu redraws, and writes a typed value only as it closes or Enter is pressed.

`createMenuWidget` returns a `MenuWidget`, whose `setEntries(entries)` draws new entries in place of the open menu's, keeping each row's state by `key`, as `MenuController.setEntries` does.

<!-- entry: fix api -->
