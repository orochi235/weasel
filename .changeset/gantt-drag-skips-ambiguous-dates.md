---
"@weasel-js/plot": patch
---

A gantt drag skips dates its `dateFormat` writes as another date's text, as `YYYYMD` writes January 11 and November 1 alike, rather than storing the wrong one.

<!-- entry: fix -->
