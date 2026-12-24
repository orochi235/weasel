---
"@weasel-js/replay": minor
---

A recording's baseline can carry the selection and the tool option values it began with, and `null` for no active tool.

`RecordingBaseline` takes `selection` (the selected ids) and `toolOptions` (each owner's values), and its `tool` takes `null`. Each is optional, so a recording made before still plays; a host's `snapshot` fills them and its `restore` puts them back.

<!-- entry: api -->
