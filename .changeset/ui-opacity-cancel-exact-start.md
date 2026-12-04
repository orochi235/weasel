---
'@weasel-js/ui': patch
---

Canceling an opacity drag in `OpacityRange` or `ColorField` now gives `onInput` back the exact alpha it began from, not that alpha rounded to a whole percent.

<!-- entry: fix -->
