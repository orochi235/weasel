---
'@weasel-js/ui': patch
---

CommandPalette's search field now sets `aria-controls` only while its list of actions is shown, so it never names a missing element.

<!-- entry: fix -->
