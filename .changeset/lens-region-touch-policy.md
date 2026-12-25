---
'@weasel-js/labkit': minor
---

An empty `<LensRegion>` inside a `<CanvasStack>` keeps the stack camera's touch policy, so a touch drag or pinch over it stays the camera's.

`CanvasStackContextValue` gains an optional `touch`, the `touch-action` mode the stack's layers carry.

<!-- entry: api fix -->
