---
'@weasel-js/labkit': patch
---

Cloning a trial copies its state through the instrument's `serialize` and `deserialize` where it has them, so a class-instance state keeps its methods. `cloneTrial` takes the instrument list as an optional third argument to find them.

<!-- entry: fix -->
