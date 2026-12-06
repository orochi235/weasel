---
'@weasel-js/svg': patch
---

`parseSvg` imports nothing for a SMIL animation whose `end` is at or before its `begin`.

Of several ends, it takes the first at or after the begin.

<!-- entry: fix -->
