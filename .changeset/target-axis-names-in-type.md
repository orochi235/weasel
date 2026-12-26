---
'@weasel-js/animator': minor
---

A target made with named `axes` takes those names, and their dotted paths, in `axisIndexes`, a hold's `axes` and a track's `axes`, and a plain object's numeric keys are named as `Object.keys` spells them.

`Target`, `TargetAxes`, `TargetOptions`, `HoldOptions` and `SampledTrack` take a second type parameter for the names, which defaults to what the value's shape names, and `AxisPaths<N>` is exported:

```ts
const fade = createTarget({ get, set, axes: { count: 1, names: ['opacity'], to: (v: number) => [v], from: (a) => a[0]! } });
animator.hold({ target: fade, value: 0.5, axes: ['opacity'] }); // was a type error
```

<!-- entry: fix api -->
