---
'@weasel-js/labkit': patch
---

Rulers declared with an inline `rulers={{ unit, lengths }}` option keep their view across renders, rather than being rebuilt and offered again on every render.

<!-- entry: fix -->
