---
'@weasel-js/history': patch
---

`History.restore` no longer lowers `nextEntryId`, so entries pushed after restoring an older snapshot never reuse an id the history already handed out.

<!-- entry: fix -->
