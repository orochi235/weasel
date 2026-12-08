---
"@weasel-js/core": minor
"@weasel-js/editing": patch
"@weasel-js/guides": patch
---

A dragged child reaches a layout strategy with its scene node, so a sequence layout that sizes children from node data previews a drag at the size it lands.

`LayoutDragged` has an optional `node`, filled by editing's move action as `LayoutChild.node` is.

<!-- entry: fix api -->
