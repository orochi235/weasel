---
'@weasel-js/animator': patch
---

A `seek` from a sampled track's `onTick` ends that frame's event firing as one from an event handler does: an event where it lands fires when playback next advances, and a frame that reached the end does not call `onDone` once the seek sends the playhead back.

<!-- entry: fix -->
