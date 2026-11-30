---
'@weasel-js/routing': patch
---

When two `useContributions` callers under one active-tool context mount together, the first one's `focused` becomes the active tool, as documented, rather than the last one's.

<!-- entry: fix -->
