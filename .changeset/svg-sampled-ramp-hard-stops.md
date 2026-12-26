---
'@weasel-js/svg': patch
---

A gradient written sampled keeps both colors of a hard stop

A ramp with a stop past 0 or 1 inside an eased span is written as sampled plain stops, and that sampling skipped a
hard stop's zero-length span: a ramp ending in red then blue at one offset padded its end red, and one opening with
two stops at one offset lost the first color. Both colors of a hard stop inside 0..1 are now written.

<!-- entry: fix data visual -->
