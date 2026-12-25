---
'@weasel-js/labkit': patch
---

The lab's zoom controls, and a trial's own zoom chrome, follow a camera's zoom limits when they change while its view stays put.

A `CameraView`'s `subscribe` now also fires after a commit that moves what `zoomRange` answers, on the 2D, orbit and scene cameras alike.

<!-- entry: fix -->
