---
'@weasel-js/renderer': patch
---

A text command with a `'bounds'` paint and no fixed width builds however many lines its text lays out to. Very long text, such as a log view, used to throw a `RangeError` while finding its leftmost line.

<!-- entry: fix -->
