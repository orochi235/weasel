---
'@weasel-js/core': major
---

`pathMotion` on a pose that is not a box no longer compiles without a `descriptor`

The default descriptor reads only a box, and a circle or a `Pose3` read through it placed garbage. A box, or any type that extends one, still needs no descriptor:

```ts
pathMotion<Circle>(path);                         // no longer compiles
pathMotion<Circle>(path, { descriptor: circles }); // names its own
```

<!-- entry: breaking fix -->
