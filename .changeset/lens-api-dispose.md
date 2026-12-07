---
'@weasel-js/labkit': minor
'@weasel-js/forge': patch
---

A lens api lets go of its Follow holds and scene listeners on `api.dispose()`, and `useLensApi` disposes one when its component unmounts, so a host's lens scene that outlives the api keeps none of them.

A host that keeps its `LensScene` across mounts builds its api with `useLensApi(scene, refs)` in place of `useState(() => createLensApi(scene, refs))`, or calls `api.dispose()` itself when it drops one.

<!-- entry: fix api -->
