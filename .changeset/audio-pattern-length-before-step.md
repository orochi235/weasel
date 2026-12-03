---
'@weasel-js/audio': patch
---

A pattern length set with `setEvents` from `beforeStep` applies to that step: it plays and reports the step's place in the new length, and a pattern that does not loop ends there if the new length is already past.

<!-- entry: fix -->
