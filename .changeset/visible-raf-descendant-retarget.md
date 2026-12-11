---
'@weasel-js/react': patch
---

A `useVisibleRaf` loop suspended on an offscreen target resumes when a descendant points the target ref at a visible element, as long as a DOM change comes with the swap.

<!-- entry: fix -->
