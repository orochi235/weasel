---
"@weasel-js/diagram": major
---

A stencil or a carried item lands in the container painted on top under it, where that container is drawn, and `diagramDropParentAt` takes a `Scene`.

It reads layers, scrolled content, and derived boxes, as the canvas does. The `DropParentScene` type is gone, since what the function reads is a whole scene. Pass the scene itself, with no cast:

```ts
diagramDropParentAt(scene as DropParentScene, point, null);  // before
diagramDropParentAt(scene, point, null);                     // after
```

<!-- entry: breaking api fix -->
