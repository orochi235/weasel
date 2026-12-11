---
'@weasel-js/animator': minor
---

A hold or a timeline track can lay over the holds on its target before it, replacing them or adding onto them, instead of mixing with them by weight.

`HoldOptions.composite`, `SampledTrack.composite` and `ClipSampledTrack.composite` take `'replace'` or `'add'`, named as Web Animations names them. A replacing hold shows over every hold that came onto the target before it, a weight under 1 letting them show through; an adding hold adds its value onto what they show, scaled by its weight, and its release commits what it added. Unset, holds mix by weight as before. Quaternion rotation blocks still mix every hold.

```ts
animator.hold({ target: x, value: 10, composite: 'add' }); // x shows whatever is under it, plus 10
```

<!-- entry: rank=5 new api -->
