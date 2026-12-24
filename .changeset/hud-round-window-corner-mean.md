---
'@weasel-js/hud': patch
---

A round HUD window pulled from a diagonal of its rim shrinks when the pointer moves inward along one axis.

The rim pull now puts the pointer on the square's diagonal, as an aspect-locked corner resize does in editing: the side is the mean of the two extents, where it used to take the larger, which ignored inward travel along one axis while outward travel grew the window.

<!-- entry: fix behavior -->
