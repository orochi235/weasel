---
'@weasel-js/ui': patch
---

A key step on a `BandEditor` range end now sends `onRangeInput` before `onRangeChange`, as a seam's key step sends `onInput` before `onChange`.

<!-- entry: fix -->
