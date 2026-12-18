---
'@weasel-js/lottie': minor
---

A Lottie import carries a position or anchor that travels a curve between its keys, and a layer that turns to face along its path.

A key's `to` and `ti` become the clip key's `handles`, travelled by distance, and an auto-oriented layer (`ao`) moves on `<id>~p.transform.motion` with the track's `face`. A layer whose x and y move on keys or easings of their own still moves without turning, with a warning.

<!-- entry: new -->
