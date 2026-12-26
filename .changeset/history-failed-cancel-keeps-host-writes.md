---
'@weasel-js/history': patch
---

A journal cancel or session discard that throws partway leaves the document exactly as it was, even when a value it found nothing to take back had been set outside the history.

<!-- entry: fix -->
