---
'@weasel-js/routing': major
'@weasel-js/core': major
---

`contentBoxOf` and `useElementSize` leave out a scroller's scrollbar, on whichever side it is drawn, so their size matches what a `ResizeObserver` reports

<!-- entry: fix -->
