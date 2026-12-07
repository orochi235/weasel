---
'@weasel-js/core': minor
---

A scene slot can keep each scene layer's paint while nothing on it changes, so a still layer beside an animating one is neither walked nor drawn again.

Set `cache: true` on the `scene` slot of `<SceneCanvas layers>` when its painters, `alphaFor` and `postProcess` read only their arguments and the nodes. A layer is then walked again only when a node on it changes, a container's children change, the zoom or density moves, or a gesture's ghosting does, and the canvas can keep a still layer's pixels between frames (`retain`).

```tsx
<SceneCanvas scene={scene} layers={{ scene: { cache: true } }} />
```

<!-- entry: rank=5 api perf -->
