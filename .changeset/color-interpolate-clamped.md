---
'@weasel-js/animator': patch
---

A custom vertex-color `interpolate` is given progress within 0..1 under an overshooting easing, as its type promises; the built-in interpolation still overshoots.

<!-- entry: fix behavior -->
