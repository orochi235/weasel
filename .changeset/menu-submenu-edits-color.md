---
"@weasel-js/menu": minor
---

A submenu entry's `edits` names the color row it is the picker of, so the color held for that row survives `setEntries`

A renderer that draws a `MenuColorEntry` as a submenu of swatches sets `edits` to that entry. The controller then carries what `setColor` wrote to the picker, or the plain color row, drawn in its place.

<!-- entry: api -->
