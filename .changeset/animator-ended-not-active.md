---
'@weasel-js/animator': patch
---

`animator.isActive` answers false, and `animator.live()` leaves it out, for an animation that has ended, including from inside its own `onDone`.

<!-- entry: rank=5 fix -->
