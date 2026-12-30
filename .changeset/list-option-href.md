---
"@weasel-js/ui": minor
---

A `Select` or `ComboBox` option can be a link.

Give an option an `href` and its row is an `<a>`: a click or Enter follows it, and a cmd-, ctrl-, shift-, or middle-click opens it in a new tab or window. Following a link selects nothing, so `selectedKey` says which row is the open page:

```tsx
<Select
  aria-label="Project"
  selectedKey={open}
  options={projects.map((p) => ({ value: p.id, label: p.name, href: `#${p.id}` }))}
/>
```

<!-- entry: new api -->
