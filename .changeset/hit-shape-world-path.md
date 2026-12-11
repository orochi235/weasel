---
'@weasel-js/routing': minor
'@weasel-js/core': minor
---

The debug overlay draws a hitbox recorded as a path. `HitShape`'s path variant now holds a world-space geom `Path`, `{ kind: 'path', path }`, in place of a `Path2D`, so the overlay can map it to the screen and a hit test can read it with `pathContainsPoint`.

<!-- entry: fix api -->
