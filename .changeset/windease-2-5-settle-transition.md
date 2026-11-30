---
'@weasel-js/labkit': patch
'@weasel-js/ui': patch
---

Requires windease 2.5.0, which keeps a resized pane from easing through its in-between sizes. A lab's nested split no longer raises "ResizeObserver loop completed with undelivered notifications" when its panels dock or undock.

<!-- entry: fix -->
