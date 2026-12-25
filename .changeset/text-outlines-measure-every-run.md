---
'@weasel-js/text': patch
---

`textToPath` and `textClusters` throw `TextOutlinesError` for a run of only spaces or line breaks in a face that cannot measure it, rather than laying the text out without it

<!-- entry: fix -->
