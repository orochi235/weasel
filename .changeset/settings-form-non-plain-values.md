---
'@weasel-js/ui': patch
---

An action's settings form whose `read` builds a fresh `Date`, or any other non-plain value, on each call renders once per dep change rather than looping until React gives up.

<!-- entry: fix -->
