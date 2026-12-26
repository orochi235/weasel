---
'@weasel-js/history': patch
---

A push's, coalesce's, or journal commit's `HistoryStep` `applied` leaves out ops that reported a no-op; the entry's `ops` still hold them for replay.

<!-- entry: fix -->
