---
'@weasel-js/quantity': patch
---

An `instant` display with `iso` writes the ISO year: four digits from `0000` to `9999`, 1 BC as `0000`, and earlier or later years with a sign and six digits (`-000044`), as `Date#toISOString` does.

<!-- entry: fix -->
