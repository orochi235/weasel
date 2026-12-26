---
'@weasel-js/diagram': patch
---

`useAvoidRouting` can be mounted in every canvas showing a scene, and a drag in any of them previews the reroute its commit writes

The canvases on one scene share one edit pass and router, removed with the last to unmount, and each previews a drag with a follower of its own, at its own view's pixel size. The first to mount makes the router with its options; another canvas's `pixelSize` and `frameBudgetMs` reach only its own drags.

<!-- entry: fix -->
