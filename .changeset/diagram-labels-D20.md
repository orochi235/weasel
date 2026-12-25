---
'@weasel-js/diagram': patch
---

An edge label inside a moved, turned, or scaled group is grabbed where it is drawn, and follows the pointer from there without jumping.

`DraggableLabel`'s `box` and `path` are in world; a box a parent turns carries that turn as `rotation` and `transform`.

<!-- entry: fix -->
