---
'@weasel-js/ui': patch
---

A read-only `BandEditor` no longer puts `aria-readonly` on its band buttons, whose role does not allow it; its range ends still carry it.

<!-- entry: fix -->
