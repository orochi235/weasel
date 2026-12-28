---
'@weasel-js/animator': minor
---

A timeline track's `weight` can be keyed over time

`SampledTrack.weight` takes a list of keyframes beside a number and a function, on the track's own clock and eased as its keys are. With `composite: 'replace'`, a weight from 0 to 1 runs the target from whatever the tracks beneath show to this track's value. A clip carries the keys as `ClipSampledTrack.weight`, so code that reads that field as a number or a name has a list to handle too. An easing that overshoots is held to 0..1.

<!-- entry: new api -->
