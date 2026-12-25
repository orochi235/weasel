---
"@weasel-js/audio": patch
---

An insert chain's `clear()` and a bus graph's `dispose()` take out every effect even when one effect's `dispose` throws.

The first error is rethrown after.

<!-- entry: fix -->
