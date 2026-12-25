---
"@weasel-js/pdf": patch
---

PDF export draws a gradient in any blend space to within about two 8-bit levels, with fewer pieces for most.

An `ease` that turns or overshoots many times can stray further.

<!-- entry: fix visual -->
