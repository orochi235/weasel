---
'@weasel-js/svg': patch
---

`parseSvg` imports nothing for a SMIL animation whose `end` falls at or before its `begin`, and ends one listing several ends at the first at or after its begin.

<!-- entry: fix -->
