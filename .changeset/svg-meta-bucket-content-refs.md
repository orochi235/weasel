---
'@weasel-js/svg': major
---

A `NamespaceMeta` bucket's `content` holds only element references (the new `NamespacedRef` type), no text.

Text in a bucket's `content` was never read or written, so a document that held it lost it silently. Text belongs to a `NamespacedElement`, in its `text` or `content`:

```ts
// before: written nowhere
{ app: { content: [{ text: 'caption' }] } }
// after
{ app: { elements: { caption: [{ attrs: {}, text: 'caption' }] } } }
```

<!-- entry: breaking api -->
