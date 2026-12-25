---
'@weasel-js/diagram': major
---

Disposing a `createPass` pass with stages left abandons it: its evaluators' `signal` aborts, and a `step()` under way rejects with an `AbortError`.

A caller that disposes a pass while a step is under way and then awaits that step catches the rejection:

```ts
pass.dispose();
await step.catch((err: unknown) => { if ((err as Error).name !== 'AbortError') throw err; });
```

A pass whose last stage has been evaluated is finished, and disposing it aborts nothing.

<!-- entry: breaking behavior -->
