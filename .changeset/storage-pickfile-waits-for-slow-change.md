---
'@weasel-js/storage': patch
---

`pickFile` resolves a file that arrives more than half a second after the picker closes, in a browser that fires `cancel`.

Such a browser is recognized from the first pick it cancels; until then, the window regaining focus with no file still counts as a cancel.

<!-- entry: fix -->
