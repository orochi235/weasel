---
'@weasel-js/path-tools': minor
---

Outline Stroke keeps a path's per-anchor fill colors on the fill it keeps underneath the outlined stroke

An outline adapter's `getPaint` may answer `vertexColors` (`OutlinePaint`), and `createPathNode` receives them as `OutlinePathSpec.vertexColors` on the kept fill only, to store on that path. `createSceneOutlinesAdapter` does both.

<!-- entry: fix api visual -->
