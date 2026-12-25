---
'@weasel-js/core': major
'@weasel-js/react': major
'@weasel-js/animator': major
'@weasel-js/paint': major
---

`core`, `react`, `animator`, and now `paint` take `@msb235/blits` 3 as their peer, and all but `react` need 3.1.

`@weasel-js/paint` had no such peer before: a gradient's easings are blits easings. Install it beside them: `npm i @msb235/blits@^3.1.0`. Code that uses blits directly follows its 2.0 notes: a voice's `locus` is `role`, a mix's `loci` is `roles`, `color({ lerp: 'oklch' })` is `ink()`, and `plot`'s cell is the option `{ cell }`. Then its 3.0 notes: among them, an anchor or a fade option blits can't carry out throws where it was ignored, and `cue` and `blend` refuse, in types, a patch written for only some of the mix's subjects.

<!-- entry: rank=10 breaking -->
