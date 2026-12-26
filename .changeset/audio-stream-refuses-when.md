---
'@weasel-js/audio': major
---

`engine.stream` refuses options carrying a `when`, at compile time and with a `TypeError` at run time, rather than delaying the element's start; a `detune` it is handed is ignored.

A `PlayOptions` object reused for a stream no longer compiles: pass the stream its own options without `when` or `detune`.

```ts
engine.stream(url, { gain: opts.gain, bus: opts.bus });
```

<!-- entry: breaking fix -->
