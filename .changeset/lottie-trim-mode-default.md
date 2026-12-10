---
'@weasel-js/lottie': patch
---

`readLottie` reads a trim with no `m` field as trimming each shape on its own, as lottie-web plays it, and warns that the import trims them as one path.

<!-- entry: fix -->
