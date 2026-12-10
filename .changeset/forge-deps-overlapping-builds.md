---
"@weasel-js/forge": patch
---

With two workshop pages loading at once, an edit's new component graph is pushed after both pages have theirs, so neither page is left holding the older graph.

<!-- entry: fix -->
