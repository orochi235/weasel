---
'@weasel-js/core': major
---

`ROTATED_POSE_DESCRIPTOR` is gone: the default descriptor and `RECT_POSE_DESCRIPTOR` already read and write a pose's `rotation`.

A canvas whose rect poses carry `rotation` needs no `poseDescriptor`. Code that named the descriptor directly uses `RECT_POSE_DESCRIPTOR`, whose `fromBounds` leaves `rotation` unset where the removed one wrote `0`.

```tsx
// before
<SceneCanvas scene={scene} poseDescriptor={ROTATED_POSE_DESCRIPTOR} />
// after
<SceneCanvas scene={scene} />
```

<!-- entry: breaking -->
