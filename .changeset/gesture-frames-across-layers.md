---
'@weasel-js/core': minor
---

`GestureFrames.acrossLayers` carries a world pose between two layers' parallax planes

A behavior that places a node in a container on another layer converts its pose with `ctx.frames.acrossLayers(id, worldPose, from, to)`. A `null` layer stands for the world the gesture edits in. A hand-built `GestureFrames` has to supply the method.

<!-- entry: api -->
