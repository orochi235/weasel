---
'@weasel-js/animator': major
---

A loop whose factories call `next` before returning starts each following pass after that factory returns, so thousands of passes that skip themselves no longer overflow the stack.

A throw from a pass started that way reaches whoever began the run of passes: the caller of `animator.loop`, or the `next` called from outside a factory.

<!-- entry: fix behavior -->
