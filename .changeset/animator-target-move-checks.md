---
'@weasel-js/animator': minor
---

`checkTargetTween` and `checkTargetSpring` throw where a tween or spring on a target would be refused, without starting it.

Call one ahead of anything that must be written only once the move can run, such as a history entry recorded before the move commits its destination.

<!-- entry: api -->
