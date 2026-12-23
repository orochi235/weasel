---
'@weasel-js/animator': minor
---

`lineBetween` and `offsetValue` do an animation's arithmetic on a value through its `TargetAxes`

`lineBetween(axes, from, to)` answers the value at each `t` of the straight way a tween takes, with angles the short way
round and rotations along the short arc. `offsetValue(axes, value, delta)` puts an offset on a value, turning its
rotations.

```ts
const at = lineBetween(target.axes, from, to);
at(0.5);
```

<!-- entry: api -->
