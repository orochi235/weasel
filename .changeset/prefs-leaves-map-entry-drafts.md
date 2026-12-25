---
'@weasel-js/ui': minor
---

A map entry's live preview writes the record its commit will, so it never lands on another row's entry

`MapEditor` takes `onDraft`, which previews an edit with the whole record, and hands `renderValue` a `draft` writer for every entry not held back.

<!-- entry: fix api -->
