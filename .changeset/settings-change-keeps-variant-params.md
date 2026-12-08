---
'@weasel-js/routing': minor
---

Editing one nested field of an action's settings in a menu keeps the rest of what the variant supplies at that key: changing `stroke.width` on a variant carrying `{ stroke: { cap: 'round', width: 2 } }` runs it with `{ stroke: { cap: 'round', width: 3 } }`.

`actionSettingsParams` takes the params the entry already carries as an optional fourth argument and merges the change into them.

<!-- entry: fix api -->
