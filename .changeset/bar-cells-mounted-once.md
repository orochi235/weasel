---
"@weasel-js/ui": patch
---

A `Bar` with `overflow="menu"` keeps each cell mounted as it folds into the More menu and comes back, so what was typed or toggled in it stays.

Each cell is drawn once, in an element the bar moves between its line and its menu. On the server such a bar draws no cells: they appear once it is hydrated, as a `ToolbarDock`'s bars do. Code that reached a cell's control as a direct child of `[data-bar-item]` finds it one element deeper, inside `[data-bar-host]`.

<!-- entry: rank=10 fix behavior -->
