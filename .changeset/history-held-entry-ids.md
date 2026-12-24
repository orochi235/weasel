---
'@weasel-js/history': minor
'@weasel-js/core': minor
---

`History.heldEntryIds()` answers the id of every entry a history holds, those in its kept branches included

It names the entries `serialize()` leaves out too, so something kept beside each entry can be let go of once its id is no longer there. It is optional on the `History` type: a history that never branches holds only its `entries()`.

<!-- entry: api -->
