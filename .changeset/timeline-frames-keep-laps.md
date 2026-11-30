---
'@weasel-js/core': patch
---

`renderTimelineFrames` leaves a looping timeline with the laps it had left, even when the span it renders runs past the timeline's duration.

<!-- entry: fix -->
