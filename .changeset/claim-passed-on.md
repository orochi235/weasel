---
"@weasel-js/routing": minor
"@weasel-js/hud": minor
"@weasel-js/devtools": patch
---

A HUD widget hands on a wheel it has no use for, so a sideways wheel over a scrolling HUD list pans the canvas.

A widget's `onPointer` may answer a `wheel` with `'pass'`. `hud.list` does so for a mostly horizontal wheel and for one past the end of its rows:

```ts
onPointer(evt) {
  if (evt.type === 'wheel' && !scrollBy(evt.deltaY)) return 'pass';
}
```

In routing, an immediate action that returns `'pass'` from a binding an exclusive claim admitted now passes the claim on: once every admitted binding has had the input, the bindings the claim barred are walked. A dispatch record lists them under the new `RankedPass` values `all-unclaimed`, `keymap-unclaimed`, and `outside-unclaimed`.

<!-- entry: api behavior fix -->
