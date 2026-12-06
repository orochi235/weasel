---
'@weasel-js/labkit': patch
---

Resetting a trial, or loading a snapshot over it, while its instrument is unmounted no longer saves the old undo history beside the new state, so a reload cannot undo past the reset.

<!-- entry: fix -->
