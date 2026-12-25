---
'@weasel-js/ui-input': minor
---

`createEachSelectionModel` takes optional `keys`, one per item, and an edit continued on a later model puts each item back by its key, skipping items since removed and leaving new ones alone, rather than by position.

<!-- entry: fix api -->
