---
'@weasel-js/history': patch
---

`commitJournalsWithin` throws for a suspended journal with one still open inside it, as `resumeJournal` on it does.

<!-- entry: fix -->
