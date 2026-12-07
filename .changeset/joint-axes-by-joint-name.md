---
'@weasel-js/animator': patch
---

`jointAxes` reads each name as a whole joint name, so a joint named `arm.rotation` beside `arm` answers its own five axes rather than throwing.

<!-- entry: fix -->
