---
'@weasel-js/labkit': major
---

Two trials whose ids and section ids hold `::` can undock their sections independently, without one panel replacing the other.

`panelKey` now encodes each part as the lab's record names do, so its key changes for an id holding `:` or another character URI encoding escapes; ordinary ids keep the key they had. Stored panels are read under their new keys with no migration, so a panel stored for such an id under the old key is not found, and code that built or compared keys itself must call `panelKey` again.

<!-- entry: breaking fix data -->
