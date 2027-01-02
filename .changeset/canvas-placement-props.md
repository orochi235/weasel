---
"@weasel-js/core": major
"@weasel-js/labkit": major
---

Canvas props require a complete coordinate mapping and a complete detached pane configuration.

This is a breaking type change. Supply both `clientToWorld` and `worldToClient`, or omit both. With `paintInto`, supply
numeric `width` and `height` and an `inputElement` prop. The target canvas and input element can be `null` while
mounting. Keep worker painting on an attached canvas. For a shared buffer in a trial, mount `SceneCanvas` directly.
The parts of the props are exported as `CanvasPropsBase`, `CanvasCoordinateMapping`, `CanvasAttached`, `CanvasPagePlacement`,
and `CanvasWorkerPlacement`.

<!-- entry: breaking fix -->
