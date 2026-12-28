---
'@weasel-js/paint': minor
---

`straightBlend(space)` is the blend of a target that mixes color and alpha apart, as SVG and PDF do, for `plainSamples`

`lendColor(from, to)` gives a fully transparent end the other's color, which such a target needs, and `straightSamples(from, to, space)` turns what it draws into samples the kit blends alike:

```ts
plainSamples(ramp, (from, to) => straightBlend('rgb')(...lendColor(from, to)));
```

<!-- entry: new api -->
