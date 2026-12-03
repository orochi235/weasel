---
'@weasel-js/lottie': minor
---

`readLottie` reads a Lottie animation into SVG nodes and a looping clip, which the SVG import's `svgNodesToKitDrafts` and `svgClipBinder` put in a scene and play.

```ts
const imported = readLottie(json, { onWarn: console.warn });
const drafts = svgNodesToKitDrafts(imported, nextId);
const binder = svgClipBinder(scene, imported, drafts, { trims: animator.trimOverrides });
animator.timeline(bindClip(imported.clip, binder));
```

Shape, solid, null and precomposition layers, parenting, in and out points, time remap, transforms, fills, strokes, gradients and trims are read; expressions, masks, mattes and modifiers are reported through `onWarn`.

<!-- entry: rank=10 new api -->
