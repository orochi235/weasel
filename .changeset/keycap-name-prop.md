---
'@weasel-js/ui': minor
'@weasel-js/gestures': minor
---

`KeyCap` and `KeyLegend` take a `name`, what a screen reader says for the key, in place of a symbol's built-in name or for a legend with none. The legends `keyLegendFromKey` and `keyLegendsFromMods` make for Windows and Linux carry one where that platform calls the key something else: ⊞ is "Super" on Linux, and ⌦ is "Delete" and ↵ "Enter" on both.

```tsx
<KeySequence keys={[{ label: '⌁', name: 'Lightning' }, { label: 'K' }]} />
```

<!-- entry: api -->
