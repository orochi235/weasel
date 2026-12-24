---
'@weasel-js/core': minor
---

A pose override can carry `hidden`, to show or hide a node on screen without writing the document.

Painting, picking, and content bounds read it. `Scene.isHidden`, exports, and the lock guard keep the document's flag.

<!-- entry: rank=5 new api -->
