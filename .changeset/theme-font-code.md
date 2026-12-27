---
"@weasel-js/theme": minor
---

Code has a face of its own, `--wzl-font-code`, set in the newly bundled Noto Sans Mono ExtraCondensed.

`--wzl-font-size-code` is inline code's size against the text around it: 90% at 13px and below, rising to 100% at
14px. Ids, readouts, and other monospaced text keep `--wzl-font-mono`, which code falls back to when `faces.css` isn't
loaded. A theme that set code's face through `font-mono` now sets `font-code`, and `font-size-code` with it if its face
is wider:

```ts
defineTheme({ name: 'acme', pins: { 'font-code': '{font-mono}', 'font-size-code': '0.9em' } });
```

The Windows 9x and classic Mac themes do this, so their code looks as it did.

<!-- entry: rank=10 new api visual -->
