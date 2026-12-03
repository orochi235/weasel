---
'@weasel-js/labkit': minor
---

On a `TrialSceneCanvas` that opens with no tool, the first tool picked on the canvas moves the trial's palette instead of being undone.

`useSceneToolSlot` takes the canvas's `defaultActiveTool` as a third argument, to tell the tool a canvas opens on from one picked on it.

<!-- entry: fix api -->
