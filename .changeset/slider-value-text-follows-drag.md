---
'@weasel-js/ui': minor
---

A `Slider` thumb's `valueText` can be a function, so its spoken value follows a drag before the value commits.

The function is called with the value the thumb shows, in the terms the thumb was given (an endless end's infinity, a
tagged value with its unit), so `aria-valuetext` tracks a drag or a key press while the controlled `value` waits. A
string works as before.

```tsx
<Slider thumbs={[{ value: index, valueText: (at) => COLORS[at] ?? 'Outside the palette' }]} … />
```

<!-- entry: rank=5 api new -->
