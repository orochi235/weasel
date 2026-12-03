---
'@weasel-js/animator': patch
---

An `edit` that shortens a timeline past its playhead brings its event firing back with the playhead, so events a later edit restores fire when playback crosses them, as their bookings already did.

<!-- entry: fix -->
