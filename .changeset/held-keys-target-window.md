---
'@weasel-js/ui': patch
---

`useHeldKeys` given a target in another window, such as a popout's or an iframe's, lets go of its keys when that window loses focus, and keeps them while focus moves inside the target.

<!-- entry: fix -->
