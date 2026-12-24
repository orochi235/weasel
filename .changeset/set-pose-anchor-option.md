---
'@weasel-js/core': minor
---

`scene.setPose` and the `setPose` op take an `anchor`, the side a resize holds, which the scene's quantize rule is handed when the edit commits

An edit pass reads it per node from the summary's new `poseAnchors`. A later write of the same node in the edit that names no anchor leaves none.

```ts
scene.setPose(id, pose, { anchor: { x: 'max', y: 'free' } });
```

<!-- entry: api -->
