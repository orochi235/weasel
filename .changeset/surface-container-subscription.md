---
'@weasel-js/labkit': major
---

A lab's lent `top` buffer, annotation overlays and lens overlays appear when a host attaches its surface container after they render, and follow it when it is replaced or detached.

`SurfaceHandle` gains `subscribeContainer`, and `useSurfaceContainer(surface)` reads the container and renders again when it changes. A handle written by hand, as a test stand-in often is, adds the member:

```ts
const handle: SurfaceHandle = {
  // …
  getContainer: () => container,
  subscribeContainer: () => () => {},
};
```

<!-- entry: breaking fix api -->
