---
'@weasel-js/registry': major
---

`xmlParseError` reads a parser's report from where the parser puts it, so a file's own XHTML `<parsererror>` is no longer taken for one

It now takes any object with a `documentElement` (a `Document` is one) rather than one with `getElementsByTagNameNS`, and answers an `XmlParseNode`, whose `textContent` holds the report:

```ts
const report = xmlParseError(new DOMParser().parseFromString(text, 'image/svg+xml'));
if (report) throw new Error(report.textContent ?? '');
```

<!-- entry: breaking fix api -->
