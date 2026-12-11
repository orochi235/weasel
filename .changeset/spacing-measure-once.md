---
'@weasel-js/guides': patch
---

`matchSpacing` measures the gaps between its targets again only when they change, so a drag calling it every frame no longer pays for every pair of siblings each time.

<!-- entry: perf -->
