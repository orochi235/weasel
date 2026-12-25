---
'@weasel-js/ui': minor
'@weasel-js/ui-logic': minor
---

A Button whose label has a bold or italic part, such as `<b>` or an inline `fontWeight`, measures that part in its own font

`ButtonFace` takes `runs`, the label as `LabelRun`s each with its weight steps and italic, which `buttonFaceOf` fills from `b`, `strong`, `i`, `em`, and inline `fontWeight` and `fontStyle`, and `measureButton` sums. For a font a class sets, pass the label's width:

```ts
domButton.measure({ children: <span className={s.heavy}>Save</span>, labelWidth: () => 52 }, c, env);
```

<!-- entry: fix api -->
