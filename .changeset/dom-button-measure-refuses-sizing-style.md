---
'@weasel-js/ui': major
---

`domButton.measure` throws on a `style` that sizes the button, and measures a `--wzl-*` token set in `style` as the drawn button reads it

A width, height, padding, border, font, line height, spacing, `display`, `writing-mode` or `--btn-*` sizing knob in `state.style` now throws, naming the property, where it used to be measured as if absent. Give a fixed width as the constraints, or set the theme's own hooks:

```ts
domButton.measure({ children: 'Save', style: { width: 160 } }, c, env);                  // throws
domButton.measure({ children: 'Save' }, { ...c, minWidth: 160, maxWidth: 160 }, env);    // a fixed width
domButton.measure({ children: 'Save', style: { '--wzl-button-h': '40px' } }, c, env);    // measured at 40px
```

<!-- entry: breaking fix -->
