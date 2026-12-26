---
"@weasel-js/geom": minor
---

Track shapes say how they go on past their ends: `TrackShape.continuation`, a `TrackContinuation` that is straight, held, periodic, or a wider stretch first.

An open arc or ellipse is periodic round its whole curve; a slice or run of a shape goes on through the rest of that shape, its lifts and corners listed. Absent, a closed shape is periodic every 1 and any other goes on straight.

<!-- entry: new api -->
