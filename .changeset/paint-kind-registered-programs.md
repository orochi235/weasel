---
'@weasel-js/renderer': major
---

A paint kind lists the programs it binds from `registerProgram` in its new `registeredPrograms`, and an undeclared one draws nothing

A shader listed there that reads raw fragment coordinates is kept out of retained surfaces and offset text scratch buffers, as one in `programs` is. A binding naming a program in neither slot is declined, and development warns once; a listed id with no source counts as reading raw.

```ts
registerProgram('stripes', { glsl: { frag: STRIPES_GLSL } });

// before
registerPaintDrawKind({ id: 'stripes', bind: () => ({ program: 'stripes' }) });

// after
registerPaintDrawKind({ id: 'stripes', registeredPrograms: ['stripes'], bind: () => ({ program: 'stripes' }) });
```

<!-- entry: breaking fix -->
