---
'@weasel-js/animator': minor
---

A target can turn as a quaternion: `rotations` on its axes names blocks that every animation, hold and timeline turns along the short arc.

`TargetAxes.rotations` lists the first axis of each block of four that holds a unit quaternion `[x, y, z, w]`. An animation's offset on one turns the committed value (offset ⊗ committed) instead of adding to it, offsets compose by the Hamilton product, holds meet along the arcs between them, and a key track slerps.

```ts
const pose = createTarget({
  get: () => node.pose,
  set: (p) => { node.pose = p; },
  // [x, y, z, qx, qy, qz, qw]
  axes: { count: 7, rotations: [3], to: (p) => [...p.position, ...p.rotation], from: (a) => toPose(a) },
});
```

A value or destination whose block is not unit length throws, and so does a hold whose `axes` name part of a block. A target with rotations never goes to the compositor.

<!-- entry: rank=10 new api -->
