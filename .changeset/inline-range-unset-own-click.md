---
'@weasel-js/ui': patch
---

An unset `InlineRange` commits a click or a key that leaves its thumb in place only on that press's own click or that key's own keyup

A press the caller vetoed with `preventDefault`, a `click()` from script, a click that lands elsewhere, another key's keyup, and a keyup after focus left commit nothing.

<!-- entry: fix -->
