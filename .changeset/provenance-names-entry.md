---
'@weasel-js/theme': major
---

A derived token's provenance names the entry that made it, so two ramps or scales that make one token name can be told apart.

`Provenance.entry` is the ramp or scale for a step, and the token's own name for a semantic, a component or a pin standing alone. A pin over a step keeps the step's entry. It is required, so a `Provenance` built by hand, as in a test fixture, needs it:

```ts
const p: Provenance = { layer: 'pins', entry: 'radius-md', rule: 'value', pinned: false };
```

<!-- entry: breaking api -->
