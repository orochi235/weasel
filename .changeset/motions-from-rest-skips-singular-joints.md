---
'@weasel-js/animator': major
---

`motionsFromRest` leaves out a joint singular at the bind pose instead of throwing, as `bindRig` already accepts one

A skin that weighs such a joint still throws, from `skinPath`. Code that caught the throw from `motionsFromRest` to find singular joints has to check the map instead:

```ts
const motions = motionsFromRest(skeleton, world);
const singular = skeleton.joints.filter((j) => world.has(j.name) && !motions.has(j.name));
```

<!-- entry: breaking fix -->
