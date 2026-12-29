---
"@weasel-js/ui": major
---

ComboBox and Select callbacks accept string and number keys when their rows are JSX children.

Use a callback that accepts both key types and narrow the key before using type-specific methods. Use the `options` prop when you want the component to infer a narrower key type from your rows.

<!-- entry: rank=4 breaking fix -->
