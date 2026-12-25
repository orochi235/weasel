---
'@weasel-js/labkit': minor
---

A trial whose camera is published from inside `render`, as `TrialSceneCanvas` and a nested `<Orbit>` publish theirs, gets its own zoom controls.

The scale bar now shows only when the camera's zoom is a scale of the world: `CameraView.zoomIsWorldScale` and `TrialChromeContext.zoomIsWorldScale` say so, `false` for an orbit, absent reading as `true`.

<!-- entry: fix api -->
