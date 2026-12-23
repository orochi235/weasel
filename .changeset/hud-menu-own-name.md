---
"@weasel-js/hud": minor
---

Screen readers announce a HUD menu by the name it was declared with, rather than as "Context menu"

A menu with no label is still called "Context menu". `MenuWidget.setEntries` takes the redrawn menu as an optional second argument, whose label becomes the menu's name.

<!-- entry: fix api -->
