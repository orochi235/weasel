---
"@weasel-js/menu": minor
---

`createMenuController` takes `onCarry`, which hears the row each old row became when an open menu is redrawn

`setEntries` calls it before any subscriber, with a `ReadonlyMap` from each old entry still in the menu to its new one, submenus' rows included. A host that keeps something about a row moves it through the map; a row the map does not name is gone.

<!-- entry: api -->
