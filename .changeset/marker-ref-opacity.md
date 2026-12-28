---
'@weasel-js/paint': minor
'@weasel-js/stroke': minor
---

A stroke's marker reference takes an `opacity`, which fades the paints the marker has of its own

A part the marker draws in the line's paint takes the line's opacity alone. `markerOf(ref)` answers the entry with its paints faded.

```ts
{ paint: { color: '#333' }, width: 2, markerEnd: { key: 'app-pin', opacity: 0.5 } }
```

<!-- entry: new api -->
