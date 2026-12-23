---
'@weasel-js/modes': patch
---

Discarding an unjournaled soft mode returns the document to how it stood at entry. That holds for edits the history has since evicted, cleared, or coalesced.

<!-- entry: fix -->
