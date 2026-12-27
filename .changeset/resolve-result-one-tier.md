---
"@weasel-js/font": major
---

`ResolveResult` is a union that carries only the face its `source` names

An `'atlas'` result has an `entry`, a `'canvas'` one a `dynamicFace`, and an `'outline'` one an `outlineFace`; a miss has
`source: 'atlas'` with none of them, and is the only one with `awaiting`. Reading a result needs no change. Code that
builds one, such as a test fixture, now names the face:

```ts
const result: ResolveResult = {
  source: 'canvas', entry: null, dynamicFace,
  resolved: { family, weight, style }, synthetic: { bold: false, italic: false },
};
```

The members are exported as `AtlasResolveResult`, `CanvasResolveResult`, `OutlineResolveResult`, and
`MissedResolveResult`.

<!-- entry: rank=3 breaking api fix -->
