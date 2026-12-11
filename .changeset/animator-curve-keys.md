---
'@weasel-js/animator': minor
---

A timeline track of number lists can travel a curve: a key's `handles` give the offsets of the control points
it arrives and leaves by, so the segment between two keys runs as a cubic Bézier, and the track's `pace` keeps
its speed even along it (`'stop'` within each segment, `'path'` over all of them). A clip carries both.

<!-- entry: new api -->
