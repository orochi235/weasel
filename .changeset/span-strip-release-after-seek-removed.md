---
'@weasel-js/ui': patch
---

A `SpanStrip` whose `onSeek` is taken away mid-drag sends that callback its release, with `held` false, so a caller paused by the hold resumes.

<!-- entry: fix -->
