---
'@weasel-js/ui': minor
---

In graph mode, a `Timeline` dims a key its nested timeline never plays, as the dope sheet does. `KeyframeLayer` and `createKeyframeLayer` take the span a curve plays as `played`, and mark a key outside it `data-past`:

```tsx
<KeyframeLayer state={state} onChange={setState} played={[0, 500]} />
```

<!-- entry: fix api -->
