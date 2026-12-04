---
'@weasel-js/editor': minor
---

`reportPasteOmissions` tells the user in one toast which shapes a paste left out and why.

Pass it as `SceneCanvas`'s `ingestion.clipboard.onOmitted` or `useClipboardOps`'s `onPasteOmitted`. `describePasteOmissions` returns the toast's title and description without showing it.

<!-- entry: api -->
