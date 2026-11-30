---
'@weasel-js/labkit': minor
---

A lab's loupe can open with lenses already parked: `createFullLoupe({ lenses })`

`<Lab loupe={createFullLoupe({ lenses })} />` mounts the full loupe, as `LOUPE_FULL` does, with each `ParkedLens` (an `id`, its `body` and `reticle` centers in lab-body px, and any `settings`) parked when it mounts, as one undo step. `<LabLoupe lenses>` takes the same list.

<!-- entry: api -->
