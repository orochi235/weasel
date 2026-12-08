---
'@weasel-js/kernel3d': patch
---

The docs of `Camera3dDep.origin` and `createCameraDep`'s `origin` now say a wheel's point arrives in the routed view's own space, so `origin` stays unset under a `<CanvasView>`.

<!-- entry: fix -->
