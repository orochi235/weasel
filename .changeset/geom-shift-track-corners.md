---
"@weasel-js/geom": major
---

`shiftTrack` parts a track at each corner turning away from the shift, returns null for any shift toward the inside of a corner, and is closed only where its shifted ends meet.

An outward corner becomes a lift of the shifted track, adding no length and drawn with no join; a shifted square outward is an open track whose open reads carry on straight past its ends. Code that shifted a cornered path inward and expected a track now gets null, as for an arc shifted to its center.

<!-- entry: breaking fix -->
