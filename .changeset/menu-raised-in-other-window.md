---
'@weasel-js/routing': minor
'@weasel-js/core': patch
'@weasel-js/ui': patch
---

A context menu raised in an iframe or popout, drawn by a host in another window, opens at the pointer and closes on a press in that frame.

`MenuOpenRequest` and `OpenMenu` take an optional `from`, the element the request was raised on; `useContextMenu` and core's context-menu action pass it.

<!-- entry: fix api -->
