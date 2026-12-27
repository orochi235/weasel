---
'@weasel-js/diagram': major
---

`EffectEditor`'s rack options no longer accept a value typed `RackOptions`, whose `chain` could draw an order the wiring disagrees with.

Type the options as `EditorLookOptions['rack']`, or take the chain out first:

```ts
const { chain, ...options } = rackOptions;
```

<!-- entry: breaking fix -->
