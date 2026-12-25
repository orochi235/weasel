---
'@weasel-js/core': minor
---

A color sample draws nodes painted with a custom shader as the canvas does, on the page and in a render worker

`createRasterSession` and `createLayerSampler` take `shaders`, registered on the renderer they make, and `useColorAtDepSource` takes the canvas's `shaders`; `<SceneCanvas shaders>` and `serveSceneRender({ shaders })` pass theirs.

```ts
const sampler = createLayerSampler({ shaders: [glow] });
```

<!-- entry: fix api -->
