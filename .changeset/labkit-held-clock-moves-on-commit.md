---
'@weasel-js/labkit': patch
---

A `HeldClock` moves its clock to a new `at` only once that render commits, never during render.

Frame listeners no longer run while React renders, and a transition that suspends leaves the shown clock where it was.

<!-- entry: fix -->
