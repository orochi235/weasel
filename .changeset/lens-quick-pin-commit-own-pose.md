---
'@weasel-js/labkit': minor
---

Releasing the quick-lens key or pinning a Follow lens commits only the lens API's own pointer pose, never another writer's preview.

`LensActionApi` gains an optional `heldPose(lensId)`, which `createLensApi` provides; a host's own API without it commits the folded override as before.

<!-- entry: fix api -->
