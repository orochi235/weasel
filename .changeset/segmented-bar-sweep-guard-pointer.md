---
'@weasel-js/ui': patch
---

After a `SegmentedBar` sweep ends, the bar takes the next click as a press once the pointer is lost, and still ignores the click from releasing a sweep canceled with Escape when another pointer presses first.

<!-- entry: fix -->
