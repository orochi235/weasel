---
'@weasel-js/ui-input': minor
'@weasel-js/ui': minor
---

`framesSweep` takes `from`, the elapsed time its walk starts at.

The frames stay `every` apart from 0, and the ones before `from` are neither walked nor shown. The default is 0.

```ts
framesSweep({ duration: 1000, loop: true }, { every: 100, passes: 'all', from: clock.elapsed });
```

<!-- entry: api -->
