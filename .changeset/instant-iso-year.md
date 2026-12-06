---
'@weasel-js/quantity': patch
---

An `iso` instant writes 1 BC as year `0000` and pads years to four digits. Years before 0 or past 9999 take a sign and six digits (`-000044`), as `Date#toISOString` writes them.

<!-- entry: fix -->
