---
'@weasel-js/core': major
---

A color sample on a worker canvas finds a node right after a drag ends or is canceled, where it missed the node until the next frame painted.

The nodes a frame hides for the page to ghost now travel with the frame: `SceneRenderInputs.ghosts` names them with their committed alphas, sent when they change, and a sample reads the list of the frame it draws again. Breaking: `SceneRenderWorker.sampleColor(point)` no longer takes an `alpha` list; pass the same pairs as `ghosts` with the frame that hides those nodes.

<!-- entry: api breaking fix -->
