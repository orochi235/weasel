---
'@weasel-js/svg': patch
---

SVG export writes a run of more than 10,000 blank lines as several tspans each stating at most 10,000, so weasel reads every one back.

<!-- entry: fix -->
