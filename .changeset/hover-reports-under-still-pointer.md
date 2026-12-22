---
'@weasel-js/core': minor
---

`SceneCanvas`'s `onHover` reports a new hovered node when a pan, a zoom, or a scene edit moves one under a still pointer

`useHoverTracking` takes a `subscribeChanges` option for the same: each change it hears repicks the last pointer position and reports through `onChange`.

<!-- entry: fix api -->
