---
"@weasel-js/kernel3d": major
---

A 3D pick meets a turned mark only on its cube, not in the empty corners of its world box, and orders hits by where the ray enters that cube.

In a `World3d` with no `bounds`, `createPickNearest`, `createNodeAtPoint3dDep`, and `worldPickIndex`'s ray queries test the unit cube each mark's shown pose carries. A world with `bounds` and the marquee keep testing the box.

<!-- entry: fix behavior -->
