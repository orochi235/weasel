---
'@weasel-js/diagram': minor
---

`createSpecHops` and `createSpecLabelPlacer` take the `composition` that `diagramScene` was given

Pass the same one, so an edge end inside a turned or nested container is read where the scene draws it. The default is unchanged, `RIGID_POSE_COMPOSITION`.

```ts
const specs = diagramScene(data, { composition });
const hopped = createSpecHops(5, { composition })(specs);
```

<!-- entry: fix api -->
