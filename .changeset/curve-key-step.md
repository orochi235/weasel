---
'@weasel-js/ui': patch
---

CurveField moves an anchor vertically by the field step when you press an arrow key.

Shift takes ten steps. With a fine grid, one step can move less than a hundredth of the range. CurveEditor and function layers accept an optional `yKeyStep`.

<!-- entry: fix api visual -->
