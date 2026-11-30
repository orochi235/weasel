---
'@weasel-js/ui': minor
---

`EffectList` can draw its cards' names as plain text, and put a consumer's own content in each card's header.

`renamable={false}` drops the in-place name field (default `true`). `renderHeaderEnd(item)` draws after the name on every card, open or not.

```tsx
<EffectList
  items={blocks}
  kinds={KINDS}
  onChange={setBlocks}
  renamable={false}
  renderHeaderEnd={(block) => <span>{block.role}</span>}
/>
```

<!-- entry: api -->
