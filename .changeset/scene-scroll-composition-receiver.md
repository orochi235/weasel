---
'@weasel-js/core': patch
---

A pose composition's `scroll` is called as a method of the composition, so one written as a class method can read `this`, and two instances of one class keep their scrolled frames apart.

<!-- entry: fix -->
