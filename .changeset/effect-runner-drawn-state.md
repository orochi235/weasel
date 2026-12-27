---
"@weasel-js/diagram": major
---

An effect runner's `drawn` takes the state that was drawn, so previews close even when resets go by undrawn.

`useEffectRunner` does this for you. A host that calls `drawn` itself passes the `runner.state` object it rendered, not a copy, in place of its run:

```ts
const { state } = runner;
draw(state.run);
runner.drawn(state); // was runner.drawn(state.run)
```

<!-- entry: breaking fix api -->
