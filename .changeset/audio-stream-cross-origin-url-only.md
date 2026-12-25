---
'@weasel-js/audio': major
---

`engine.stream` takes `crossOrigin` only with a URL, and throws when it comes with a media element, which would have played cross-origin media as silence.

An element of your own needs its `crossOrigin` set before its `src`. URL options are typed `StreamUrlOptions`; `StreamOptions` no longer carries `crossOrigin`.

```ts
const el = new Audio();
el.crossOrigin = 'anonymous';
el.src = 'https://cdn.example/theme.ogg';
engine.stream(el);
engine.stream('https://cdn.example/theme.ogg', { crossOrigin: 'anonymous' });
```

<!-- entry: breaking fix api -->
