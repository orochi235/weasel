---
"@weasel-js/editing": minor
"@weasel-js/core": minor
---

Alt-dragging, duplicating, or repeating a duplicate of a node whose pose derives from other nodes, such as a live path effect, lands the copy where it was put, by also copying what it derives from.

The extra copies keep their originals' parents and `hidden` flags and are not selected. A node that derives only its path, as a wire does, still follows its originals' endpoints when they were not copied. `PlaceCopy` is given a fourth argument, `source`, true for these extra copies.

<!-- entry: rank=5 fix api -->
