---
"@weasel-js/diagram": major
---

Deleting a sequence lifeline's destruction cross removes every destroy mark behind it, so a repeated one no longer brings the cross back.

`SeqLifelinePlace.destroyedBy` is now a list of every destroy mark that ends the lifeline, in step order, rather than the last one alone.

```ts
// before
const at = lifeline.destroyedBy; // StepPlace | undefined
// after
const all = lifeline.destroyedBy ?? []; // readonly StepPlace[]
```

<!-- entry: breaking fix -->
