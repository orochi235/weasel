---
'@weasel-js/react': patch
---

`watchElementMove` reports a move of a partly clipped element once, rather than again from a report already queued on an observer it had replaced.

<!-- entry: fix -->
