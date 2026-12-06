---
'@weasel-js/ui': patch
---

The recent-colors list no longer reloads when `sessionStorage` is cleared or written; only `localStorage` changes from another tab reach it.

<!-- entry: fix -->
