---
"@weasel-js/registry": major
---

An own-property miss leaves optional keys in the probe's type.

For tables with optional properties, use `getOwn` and check the returned value when you need to read it. `hasOwnKey` returns a plain boolean for those tables.

<!-- entry: rank=30 fix breaking -->
