---
'@weasel-js/animator': patch
---

A custom vertex-color `interpolate` is given progress clamped to 0..1, as its type promises.

Under an overshooting easing the built-in interpolation still overshoots.

<!-- entry: fix behavior -->
