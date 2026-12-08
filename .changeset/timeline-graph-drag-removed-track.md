---
'@weasel-js/ui': patch
---

A `Timeline` graph-mode key drag whose track is removed mid-drag, or whose timeline unmounts, sends nothing more, so a consumer echoing `onInput` no longer gets the removed track back.

<!-- entry: fix -->
