---
'@weasel-js/ui': minor
---

A `Slider` thumb with a custom `render` can sit in a dot's or a notched thumb's box

```tsx
<Slider thumbs={thumbs} thumbShape={{ render: () => <Face />, box: 'dot' }} min={0} max={100} onInput={setThumbs} />
```

`box` defaults to `'tab'`, the box a custom thumb has always had. `ThumbBox` names the three.

<!-- entry: rank=4 new api -->
