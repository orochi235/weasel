---
'@weasel-js/ui': minor
---

`domButton` and `domItemList` take a `labelText` hook that supplies the text of a label rendered by a component, such as a translation, so measuring counts its width.

```tsx
domButton.measure({ children: <FormattedMessage id="save" />, labelText: () => intl.formatMessage({ id: 'save' }) }, c, env);
domItemList.measure({ props: { rows }, labelText: (row) => messages[row.id] }, c, env);
```

A label that is plain text measures as before.

<!-- entry: fix api -->
