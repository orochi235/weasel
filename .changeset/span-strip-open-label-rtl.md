---
'@weasel-js/ui': patch
---

In a right-to-left page, a narrow `SpanStrip` span with nothing after it runs its label on toward the strip's end, as it does left to right, rather than out past the strip's start where it was cut off.

<!-- entry: fix visual -->
