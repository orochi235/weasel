---
'@weasel-js/routing': patch
'@weasel-js/core': patch
---

`layoutBoxOf` keeps an element's offset sizes when its client rect gives only a position, instead of answering 0 × 0

<!-- entry: fix -->
