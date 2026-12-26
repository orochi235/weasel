---
'@weasel-js/routing': major
---

An ongoing action bound to a one-shot input (a key, click, double click, long press, context menu, wheel, pinch, drop, paste or multitouch tap) starts and commits at once, leaving nothing in flight

Its handle's `onEnd(ctx, 'commit')` runs right after `start`, so a scrub bound to a plain key no longer keeps its overlay and engaged channel until the next press. An action that needs to stay in flight from a key binds `keyHeld`, which ends on the keyup:

```ts
{ spec: { kind: 'key', key: 'j' }, actionId: 'scrub' }     // commits at once
{ spec: { kind: 'keyHeld', key: 'j' }, actionId: 'scrub' } // in flight until j is released
```

<!-- entry: breaking fix behavior -->
