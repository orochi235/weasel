---
'@weasel-js/routing': minor
'@weasel-js/core': patch
'@weasel-js/ui': patch
---

A context menu raised in an iframe or popout and drawn by a host in another window opens at the pointer, and a press back in that frame closes it.

`MenuOpenRequest` and `OpenMenu` take an optional `from`, the element the request was raised on; `useContextMenu` and core's context-menu action pass it.

<!-- entry: fix api -->
