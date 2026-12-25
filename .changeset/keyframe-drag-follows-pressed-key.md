---
'@weasel-js/ui': minor
---

A keyframe drag keeps previewing, selecting, and committing the key or segment it pressed when the owner inserts or removes keys mid-drag

`KeyframeDrag` takes optional `pressed`, the key the drag pressed (for a handle, the key its segment runs into), and `count`, how many keys there were when it was placed. The layer fills them in; with them, a drag follows its key by identity, and `applyKeyframeDrag` applies it there. A drag without them means its index, as before.

<!-- entry: fix api -->
