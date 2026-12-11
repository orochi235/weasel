---
'@weasel-js/react': patch
---

An update-phase `useVisibleRaf` loop that another update's frame cancels and asks for again runs on its own next frame, rather than once more in the frame that canceled it.

<!-- entry: fix -->
