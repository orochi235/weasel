---
"@weasel-js/core": minor
---

A canvas handle's `isLayerPainted(layer)` says whether the canvas paints a layer registered on it.

It answers by the canvas's `layerVisibility` and `layerOrder` as they are now, the test `hitTestExtras` applies. A layer's owner asks it before doing something for the layer outside the canvas's input, such as taking keys:

```ts
if (!api.isLayerPainted(layer)) return;
```

An object that implements `CanvasExtensionApi` itself has to add the method.

<!-- entry: api -->
