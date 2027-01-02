---
"@weasel-js/core": minor
"@weasel-js/editing": minor
---

Custom insert factories receive kit geometry in the same plane as the drag bounds.

The optional third argument maps points from the gesture plane to the destination plane. Use it for geometry in custom extras. Radial kit extras use the smaller axis scale for their scalar radius.

<!-- entry: fix api -->
