---
'@weasel-js/core': minor
---

`useScene` and `createScene` ask for a `composition` for a rect pose subtype the default rigid fold cannot give back as that type

The default fold writes `x`, `y`, `rotation`, and `transform`, and drops a plain `transform`, so a pose that narrows one of them (`rotation: 0`, a required `transform`) came back outside its own type. This is breaking for such poses: pass the composition they need. `RectPose`, and subtypes that only add fields or require `rotation: number`, need no change. The rule is the exported `FoldsRigidly<TPose>`.

```ts
createScene<D, L, RectPose & { transform: PoseLinear }>({ systemLayers, composition: myComposition });
```

<!-- entry: breaking fix api -->
