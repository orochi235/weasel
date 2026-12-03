---
'@weasel-js/labkit': minor
---

A trial's tool rail goes back to each `TrialTool.shortcut` once its `TrialSceneCanvas` unmounts, rather than keeping the scene's keys.

`RenderContext.trial.setToolShortcuts` takes `undefined` to withdraw the keys an instrument reported.

<!-- entry: fix api -->
