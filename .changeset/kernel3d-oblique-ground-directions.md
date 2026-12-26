---
'@weasel-js/kernel3d': patch
---

Under an `up` off every world axis, the 3D ground grid and Shift-held moves run along the directions `groundAxes(up).dirs` names. With any `up` but +y, a `constrain` step that does not divide 90 degrees now counts from `dirs.u`.

<!-- entry: fix rank=-5 -->
