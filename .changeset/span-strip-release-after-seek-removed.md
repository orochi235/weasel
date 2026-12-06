---
'@weasel-js/ui': patch
---

A `SpanStrip` whose `onSeek` is removed mid-drag sends that callback its release, so a caller paused by the hold resumes.

<!-- entry: fix -->
