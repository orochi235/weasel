---
'@weasel-js/quantity': patch
---

An `instant` display reads back the text it writes, in its locale's form and its own time zone. `26/11/2026` reads in `en-GB`, and a wall time reads in the display's `timeZone` rather than the runtime's; ISO text with an offset or `Z` still reads at that offset.

<!-- entry: fix -->
