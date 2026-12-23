---
"@weasel-js/ui": major
---

Keyboard context menus highlight the first row when the trigger is in another window.

`useContextMenu` now returns `{ ref, onContextMenu }`. Attach both to the trigger, or attach the ref to an ancestor in the trigger's window when several rows share the handler.

<!-- entry: rank=10 breaking -->
