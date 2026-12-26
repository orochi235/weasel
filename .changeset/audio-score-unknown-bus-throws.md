---
'@weasel-js/audio': major
---

`createScore` throws on a `bus` the engine does not have, instead of playing silently.

A score given an unknown bus used to start and report bars while every note failed. Pass one of the engine's buses,
or leave `bus` out for its first:

```ts
createScore(engine, { mood, bus: 'music' }); // throws `unknown bus "music"` unless the engine has it
```

<!-- entry: breaking fix -->
