---
'@weasel-js/quantity': patch
---

An `instant` display reads back the text it writes: in its locale's own field order and names (`26/11/2026` in `en-GB`), with a wall time read in the display's `timeZone` rather than the runtime's. ISO text with an offset or `Z` still reads at that offset.

<!-- entry: fix -->
