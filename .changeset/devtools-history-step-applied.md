---
'@weasel-js/devtools': minor
---

The devtools History tab shows the ops a session's discard or a journal's cancel applied for no entry

`DevtoolsHistoryRecord` carries them as the optional `applied`, `{ opCount, ops }`, and its `opCount` counts them.

<!-- entry: fix api -->
