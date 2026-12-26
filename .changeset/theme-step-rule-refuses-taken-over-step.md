---
'@weasel-js/theme': major
---

A step, offset or contrast rule landing on an inherited ramp step that a child's own token took over is reported invalid

Before, the rule resolved to the child's semantic or component of that name. A theme that relied on it points the rule at the child's token instead:

```ts
semantics: { accent: { ref: 'gray-50' } } // not { step: 'gray/50' } once the child defines gray-50
```

<!-- entry: breaking fix -->
