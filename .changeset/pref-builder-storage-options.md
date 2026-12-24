---
'@weasel-js/prefs-schema': major
'@weasel-js/prefs': major
---

A `pref` builder's `auto` and `encoding` are typed from the options passed, not from a type argument

An explicit type argument no longer compiles beside an `encoding` or an `auto`. Leave it out, and the option type is read from the options:

```ts
pref.enum<Style>('Style', 'normal', ['normal', 'italic'], { encoding }); // before
pref.enum('Style', 'normal', ['normal', 'italic'], { encoding });        // after
```

<!-- entry: breaking fix api -->
