---
"@weasel-js/core": minor
---

`liveSources(read)` gives a layer whose draw reads its redraw sources live a subscription that follows them.

Its `subscribe` is the layer's `subscribe`; call `reconcile(list)` from `draw` with the sources about to be drawn, and every listener moves onto them. `createViewportLayer` and `createViewMarkerLayer` use it.

```ts
const sources = liveSources(() => stack());
const layer: RenderLayer<Data> = {
  id, label,
  subscribe: sources.subscribe,
  draw: (data, view, dims) => {
    const layers = stack();
    sources.reconcile(layers);
    return layers.flatMap((l) => l.draw(data, view, dims));
  },
};
```

<!-- entry: new api -->
