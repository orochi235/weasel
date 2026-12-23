---
"@weasel-js/forge": patch
---

A story loader's `answers.setGlobals` is called as a method of its own object in a workshop trial, as an isolated frame calls it.

<!-- entry: fix -->
