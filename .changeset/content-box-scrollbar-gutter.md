---
'@weasel-js/routing': patch
'@weasel-js/core': patch
---

`contentBoxOf` and `useElementSize` leave out a scroller's scrollbar, on whichever side it is drawn, so their size matches what a `ResizeObserver` reports

<!-- entry: fix -->
